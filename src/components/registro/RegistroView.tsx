import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { SaleForm, type SaleFormValues } from '@/components/registro/SaleForm';
import { SalesList } from '@/components/registro/SalesList';
import type { PaymentMethod, Sale } from '@/lib/supabase';

interface Props {
  methods: PaymentMethod[];
  sales: Sale[];
  onAddSales: (v: SaleFormValues[]) => Promise<void>;
  onDeleteSale: (id: string) => void;
  onUpdateSale: (id: string, patch: Partial<Sale>) => void;
}

export function RegistroView(props: Props) {
  const [showSaleForm, setShowSaleForm] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-slate-500">Registro de ventas por turno, método de pago y tasa BCV.</p>
        <button
          onClick={() => setShowSaleForm(true)}
          className="ml-auto flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98] transition"
        >
          <Plus size={16} />
          Nueva venta
        </button>
      </div>

      {props.methods.filter((m) => m.active).length === 0 ? (
        <Card>
          <CardContent className="text-center py-10 text-slate-400">
            No hay métodos de pago activos. Actívalos en la pestaña Métodos para poder registrar ventas.
          </CardContent>
        </Card>
      ) : (
        <SalesList
          sales={props.sales}
          methods={props.methods}
          onDelete={props.onDeleteSale}
          onUpdate={props.onUpdateSale}
        />
      )}

      {showSaleForm && <SaleForm methods={props.methods} onClose={() => setShowSaleForm(false)} onSubmit={props.onAddSales} />}
    </div>
  );
}
