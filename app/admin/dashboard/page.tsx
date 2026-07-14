'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Order {
  id: number;
  table_id: string;
  items: Array<{ name: string; quantity: number }>;
  total_price: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  created_at: string;
}

export default function KitchenDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    async function fetchOrders() {
      const { data } = await supabase
        .from('orders')
        .select('*')
        .neq('order_status', 'served')
        .order('created_at', { ascending: false });
      if (data) setOrders(data);
    }
    fetchOrders();

    const channel = supabase.channel('kitchen-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setOrders((prev) => [payload.new as Order, ...prev]);
        } else if (payload.eventType === 'UPDATE') {
          const updated = payload.new as Order;
          if (updated.order_status === 'served') {
            setOrders((prev) => prev.filter((o) => o.id !== updated.id));
          } else {
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          }
        }
      }).subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // FIXED: Status update hone ke baad local UI ko bhi update karega
  const updateStatus = async (id: number, nextStatus: string) => {
    const { error } = await supabase
      .from('orders')
      .update({ order_status: nextStatus })
      .eq('id', id);

    if (!error) {
      if (nextStatus === 'served') {
        // Agar serve ho gaya toh screen se hata do
        setOrders((prev) => prev.filter((o) => o.id !== id));
      } else {
        // Agar preparing chal raha hai toh status text update karo
        setOrders((prev) => prev.map((o) => o.id === id ? { ...o, order_status: nextStatus } : o));
      }
    }
  };

  // FIXED: Cash paid par click karne par local state instant badlegi
  const markAsPaid = async (id: number) => {
    const { error } = await supabase
      .from('orders')
      .update({ payment_status: 'paid' })
      .eq('id', id);

    if (!error) {
      setOrders((prev) => prev.map((o) => o.id === id ? { ...o, payment_status: 'paid' } : o));
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 p-8 font-sans">
      <header className="flex justify-between items-center mb-10 border-b border-neutral-800 pb-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white font-serif">The Messy Door</h1>
          <p className="text-neutral-400 text-sm mt-0.5 font-medium">Live Order Station Control</p>
        </div>
        <div className="bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-2xl text-xs font-bold border border-emerald-500/20 shadow-inner animate-pulse tracking-wider">
          ● ENGINE ONLINE
        </div>
      </header>

      {orders.length === 0 ? (
        <div className="text-center text-neutral-600 py-24 text-lg font-medium tracking-wide">No incoming tickets at the moment.</div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-2xl flex flex-col justify-between transition-all hover:border-neutral-700">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <span className="text-lg font-black bg-neutral-800 px-4 py-2 rounded-xl border border-neutral-700 text-amber-200">
                    Table {order.table_id}
                  </span>
                  <span className={`text-[10px] tracking-widest font-black uppercase px-2.5 py-1 rounded-lg ${
                    order.order_status === 'pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  }`}>
                    {order.order_status}
                  </span>
                </div>

                <div className="divide-y divide-neutral-800/60 my-5 bg-neutral-950/40 p-3 rounded-2xl border border-neutral-800/40">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between py-3 text-sm font-semibold">
                      <span className="text-neutral-300">{item.name}</span>
                      <span className="text-white bg-neutral-800 px-2.5 py-0.5 rounded-lg text-xs font-bold border border-neutral-700/50">x{item.quantity}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-neutral-800/80 space-y-4">
                <div className="flex justify-between text-xs font-bold px-1">
                  <span className="text-neutral-500">PAY: {order.payment_method.toUpperCase()}</span>
                  <span className={order.payment_status === 'paid' ? 'text-emerald-400' : 'text-amber-500'}>
                    {order.payment_status.toUpperCase()}
                  </span>
                </div>

                <div className="flex gap-2">
                  {order.payment_status !== 'paid' && (
                    <button onClick={() => markAsPaid(order.id)} className="flex-1 bg-neutral-800 hover:bg-neutral-700 text-xs font-black py-3 rounded-xl transition-all border border-neutral-700/50 text-neutral-300">
                      CASH PAID
                    </button>
                  )}

                  {order.order_status === 'pending' ? (
                    <button onClick={() => updateStatus(order.id, 'preparing')} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-xs font-black py-3 rounded-xl transition-all text-white shadow-lg shadow-indigo-600/20">
                      PREPARE
                    </button>
                  ) : (
                    <button onClick={() => updateStatus(order.id, 'served')} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-xs font-black py-3 rounded-xl transition-all text-white shadow-lg shadow-emerald-600/20">
                      SERVED
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}