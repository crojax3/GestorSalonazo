import { useEffect, useRef, useState } from 'react';
import { ClipboardList, CalendarDays, CreditCard, RefreshCw, AlertCircle, Receipt, ChartPie, Truck, Landmark, Droplets, Boxes, Bell, LogOut, UserCog, Loader2, UtensilsCrossed } from 'lucide-react';
import { useAppData } from '@/hooks/useAppData';
import { endOfMonth, toISODate } from '@/lib/format';
import { RegistroView } from '@/components/registro/RegistroView';
import { LiquidezView } from '@/components/liquidez/LiquidezView';
import { InventarioView } from '@/components/inventario/InventarioView';
import { CierresView } from '@/components/cierres/CierresView';
import { MetodosView } from '@/components/metodos/MetodosView';
import { GastosView } from '@/components/gastos/GastosView';
import { ResumenView } from '@/components/resumen/ResumenView';
import { SuppliersView } from '@/components/proveedores/SuppliersView';
import { RecipeCostingView } from '@/components/recetas/RecipeCostingView';
import { BancosView } from '@/components/bancos/BancosView';
import { LoginView } from '@/components/auth/LoginView';
import { UsersPanel } from '@/components/auth/UsersPanel';
import { Badge } from '@/components/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { seedDemoData } from '@/lib/seedData';
import { supabase, type AppUser, type AppRole, type Sale } from '@/lib/supabase';
import { loadSessionUser, logout, roleLabel, fetchAllUsers } from '@/lib/auth';

type View = 'registro' | 'liquidez' | 'inventario' | 'gastos' | 'cierres' | 'resumen' | 'bancos' | 'proveedores' | 'metodos' | 'recetas';

const ROLE_ALLOWED_VIEWS: Record<Exclude<AppRole, null>, View[]> = {
  admin: ['registro', 'liquidez', 'inventario', 'recetas', 'gastos', 'cierres', 'resumen', 'bancos', 'proveedores', 'metodos'],
  gastos: ['gastos', 'liquidez'],
  inventario: ['inventario'],
};

const NAV: { id: View; label: string; icon: typeof ClipboardList }[] = [
  { id: 'registro', label: 'Ventas', icon: ClipboardList },
  { id: 'liquidez', label: 'Liquidez / Terceros', icon: Droplets },
  { id: 'inventario', label: 'Inventario', icon: Boxes },
  { id: 'recetas', label: 'Costos de Platos', icon: UtensilsCrossed },
  { id: 'gastos', label: 'Gastos', icon: Receipt },
  { id: 'cierres', label: 'Cierres', icon: CalendarDays },
  { id: 'resumen', label: 'Resumen General', icon: ChartPie },
  { id: 'bancos', label: 'Bancos', icon: Landmark },
  { id: 'proveedores', label: 'Proveedores', icon: Truck },
  { id: 'metodos', label: 'Métodos', icon: CreditCard },
];

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [showUsers, setShowUsers] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const data = useAppData({ auditName: user?.full_name ?? null });

  const [view, setView] = useState<View>('registro');
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadSessionUser()
      .then(setUser)
      .finally(() => setSessionLoading(false));
  }, []);

  function flashToast(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 8000);
  }

  // Tiempo real: refresca los datos cuando cualquier usuario cambia algo
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('salonazo-live')
      .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
        data.refresh();
        if (payload.table === 'app_users') {
          fetchAllUsers()
            .then((users) => {
              const pend = users.filter((u) => u.status === 'pendiente').length;
              setPendingCount((prev) => {
                if (pend > prev && user.role === 'admin') {
                  flashToast('Nueva solicitud de registro recibida.');
                }
                return pend;
              });
            })
            .catch(() => undefined);
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Contador de solicitudes pendientes para el admin
  useEffect(() => {
    if (!user || user.role !== 'admin') {
      setPendingCount(0);
      return;
    }
    fetchAllUsers()
      .then((users) => setPendingCount(users.filter((u) => u.status === 'pendiente').length))
      .catch(() => undefined);
  }, [user, showUsers]);

  // Permisos: si el rol actual no puede ver la vista activa, redirige a la suya
  useEffect(() => {
    if (!user) return;
    const allowed = ROLE_ALLOWED_VIEWS[(user.role ?? 'gastos') as Exclude<AppRole, null>];
    if (!allowed.includes(view)) {
      setView(allowed[0]);
    }
  }, [user, view]);

  async function handleSeed() {
    setSeeding(true);
    setSeedMsg(null);
    try {
      const r = await seedDemoData(data.methods, data.expenseCategories, data.expenseSubcategories);
      setSeedMsg(`Datos de prueba creados: ${r.sales} ventas, ${r.cashBacks} vueltos, ${r.tips} propinas y ${r.expenses} gastos en los últimos 30 días.`);
      await data.refresh();
    } catch (e) {
      setSeedMsg(e instanceof Error ? e.message : 'No se pudieron crear los datos de prueba.');
    } finally {
      setSeeding(false);
    }
  }

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-sky-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onSignedIn={(u) => {
          setUser(u);
          setView(u.role === 'inventario' ? 'inventario' : u.role === 'gastos' ? 'gastos' : 'registro');
        }}
      />
    );
  }

  const role = user.role;
  const isAdmin = role === 'admin';
  const allowedViews = ROLE_ALLOWED_VIEWS[(role ?? 'gastos') as Exclude<AppRole, null>];
  const navItems = NAV.filter((n) => allowedViews.includes(n.id));
  const hasNoData = isAdmin && data.sales.length === 0 && data.expenses.length === 0;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 mr-auto">
            <div className="w-10 h-10 rounded-xl bg-sky-600 flex items-center justify-center text-white">
              <ClipboardList size={20} />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">Gestor Salonazo</h1>
              <p className="text-xs text-slate-400">Movimientos Generales</p>
            </div>
          </div>
          <nav className="flex gap-1 rounded-xl bg-slate-100 p-1 order-3 sm:order-2 w-full sm:w-auto overflow-x-auto">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setView(id)}
                className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition whitespace-nowrap ${
                  view === id ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-1 order-2 sm:order-3">
            {hasNoData && !seeding && (
              <button
                onClick={handleSeed}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition"
                title="Cargar datos de prueba"
              >
                <ClipboardList size={15} />
                <span className="hidden sm:inline">Datos de prueba</span>
              </button>
            )}
            {isAdmin && (
              <button
                onClick={() => setShowUsers(true)}
                className="relative p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                title="Usuarios y solicitudes"
              >
                <Bell size={18} />
                {pendingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-rose-600 text-white text-[10px] font-bold px-1">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}
            <button
              onClick={() => data.refresh()}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              title="Actualizar"
            >
              <RefreshCw size={18} />
            </button>
            <div className="flex items-center gap-2 pl-2 ml-1 border-l border-slate-200">
              <div className="text-right leading-tight hidden sm:block">
                <p className="text-xs font-semibold text-slate-700">{user.full_name}</p>
                <p className="text-[10px] text-slate-400">{roleLabel(role)}</p>
              </div>
              <button
                onClick={() => {
                  logout();
                  setUser(null);
                }}
                className="flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition"
                title="Cerrar sesión"
              >
                <LogOut size={15} />
                <span className="hidden md:inline">Cerrar sesión</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 pb-16">
        {isAdmin && pendingCount > 0 && (
          <button
            onClick={() => setShowUsers(true)}
            className="mb-5 w-full flex items-center gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800 hover:bg-amber-100 transition"
          >
            <UserCog size={18} className="shrink-0" />
            <span>
              Hay <span className="font-bold">{pendingCount}</span> solicitud{pendingCount > 1 ? 'es' : ''} de registro pendiente{pendingCount > 1 ? 's' : ''}. Revisa el panel de usuarios para aprobarlas y asignar un rol.
            </span>
          </button>
        )}

        {data.error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">No se pudieron cargar los datos.</p>
              <p className="text-rose-600 text-xs mt-0.5">{data.error}</p>
            </div>
          </div>
        )}

        {seedMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
            <ClipboardList size={18} className="shrink-0 mt-0.5" />
            <p>{seedMsg}</p>
          </div>
        )}

        {view === 'registro' && isAdmin && (
          <RegistroView
            methods={data.methods}
            sales={data.sales}
            onAddSales={data.addSales}
            onDeleteSale={data.deleteSale}
            onUpdateSale={async (id: string, patch: Partial<Sale>) => data.updateSale(id, patch)}
          />
        )}

        {view === 'liquidez' && (isAdmin || role === 'gastos') && (
          <LiquidezView
            methods={data.methods}
            sales={data.sales}
            cashBacks={data.cashBacks}
            tips={data.tips}
            deliveries={data.deliveries}
            onAddCashBack={data.addCashBack}
            onDeleteCashBack={data.deleteCashBack}
            onAddTip={data.addTip}
            onDeleteTip={data.deleteTip}
            onAddDelivery={data.addDelivery}
            onDeleteDelivery={data.deleteDelivery}
          />
        )}

        {view === 'inventario' && (isAdmin || role === 'inventario') && (
          <InventarioView
            items={data.inventoryItems}
            movements={data.inventoryMovements}
            closures={data.inventoryClosures}
            categories={data.inventoryCategories}
            units={data.inventoryUnits}
            refRate={data.openingBalances.find((b) => b.period_month === toISODate(endOfMonth(new Date())).slice(0, 7))?.ref_rate ?? 0}
            isAdmin={isAdmin}
            onSaveItem={data.saveInventoryItem}
            onDeleteItem={data.deleteInventoryItem}
            onAddMovements={data.addInventoryMovements}
            onDeleteMovement={data.deleteInventoryMovement}
            onSaveClosure={data.saveInventoryClosure}
            onSaveCategory={data.saveInventoryCategory}
            onDeleteCategory={data.deleteInventoryCategory}
            onSaveUnit={data.saveInventoryUnit}
            onDeleteUnit={data.deleteInventoryUnit}
          />
        )}

        {view === 'recetas' && isAdmin && (
          <RecipeCostingView
            items={data.inventoryItems}
            movements={data.inventoryMovements}
            units={data.inventoryUnits}
            recipes={data.recipes}
            recipeItems={data.recipeItems}
            onSaveRecipe={data.saveRecipe}
            onDeleteRecipe={data.deleteRecipe}
          />
        )}

        {view === 'gastos' && (isAdmin || role === 'gastos') && (
          <GastosView
            expenses={data.expenses}
            methods={data.methods}
            categories={data.expenseCategories}
            subcategories={data.expenseSubcategories}
            suppliers={data.suppliers}
            isAdmin={isAdmin}
            onAddExpenses={data.addExpenses}
            onDeleteExpense={data.deleteExpense}
            onSaveCategory={data.saveCategory}
            onDeleteCategory={data.deleteCategory}
            onSaveSubcategory={data.saveSubcategory}
            onDeleteSubcategory={data.deleteSubcategory}
          />
        )}

        {view === 'cierres' && isAdmin && (
          <CierresView
            sales={data.sales}
            cashBacks={data.cashBacks}
            tips={data.tips}
            expenses={data.expenses}
            methods={data.methods}
            onDeleteSale={data.deleteSale}
            onUpdateSale={async (id: string, patch: Partial<Sale>) => data.updateSale(id, patch)}
          />
        )}

        {view === 'resumen' && isAdmin && (
          <ResumenView
            sales={data.sales}
            expenses={data.expenses}
            categories={data.expenseCategories}
            subcategories={data.expenseSubcategories}
            movements={data.bankMovements}
            openingBalances={data.openingBalances}
            bankAccounts={data.bankAccounts}
            statementRows={data.statementRows}
            methods={data.methods}
            cashBacks={data.cashBacks}
            tips={data.tips}
            deliveries={data.deliveries}
            onSaveOpeningBalance={data.saveOpeningBalance}
            onAddMovements={data.addBankMovements}
            onDeleteMovement={data.deleteBankMovement}
          />
        )}

        {view === 'bancos' && isAdmin && (
          <BancosView
            accounts={data.bankAccounts}
            methods={data.methods}
            sales={data.sales}
            expenses={data.expenses}
            transfers={data.transfers}
            statementRows={data.statementRows}
            onSaveAccount={data.saveBankAccount}
            onDeleteAccount={data.deleteBankAccount}
            onSaveTransfer={data.saveTransfer}
            onSaveColumnMapping={data.saveColumnMapping}
            onImportRows={data.importStatementRows}
            onConfirmMatch={data.confirmMatch}
            onClassifyRow={data.classifyRow}
            onDeleteRow={data.deleteStatementRow}
          />
        )}

        {view === 'proveedores' && isAdmin && (
          <SuppliersView
            suppliers={data.suppliers}
            categories={data.expenseCategories}
            onSave={data.saveSupplier}
            onDelete={data.deleteSupplier}
          />
        )}

        {view === 'metodos' && isAdmin && (
          <MetodosView
            methods={data.methods}
            onSave={data.saveMethod}
            onToggle={data.toggleMethod}
            onDelete={data.deleteMethod}
          />
        )}
      </main>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl bg-slate-800 px-4 py-3 text-sm font-medium text-white shadow-lg">
          <Bell size={16} className="text-amber-300 shrink-0" />
          {toast}
        </div>
      )}

      <UsersPanel
        open={showUsers}
        onClose={() => setShowUsers(false)}
        currentUserId={user.id}
      />
    </div>
  );
}
