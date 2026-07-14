'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';

interface MenuItem {
  id: number;
  name: string;
  price: number;
  category: string;
}

export default function CustomerMenu() {
  const params = useParams();
  const tableId = params.tableId as string;

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [cart, setCart] = useState<{ [key: number]: number }>({});
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'cash'>('online');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchMenu() {
      const { data } = await supabase.from('menu').select('*').eq('is_available', true);
      if (data) setMenuItems(data);
      setLoading(false);
    }
    fetchMenu();
  }, []);

  const categories = ['All', ...Array.from(new Set(menuItems.map(item => item.category)))];
  const filteredItems = selectedCategory === 'All' ? menuItems : menuItems.filter(item => item.category === selectedCategory);

  const updateQuantity = (id: number, delta: number) => {
    setCart((prev) => {
      const current = prev[id] || 0;
      const next = current + delta;
      if (next <= 0) {
        const { [id]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: next };
    });
  };

  const calculateTotal = () => menuItems.reduce((sum, item) => sum + (cart[item.id] || 0) * item.price, 0);

  const placeOrder = async () => {
    const total = calculateTotal();
    if (total === 0) return;

    const orderItems = menuItems
      .filter((item) => cart[item.id] > 0)
      .map((item) => ({ id: item.id, name: item.name, quantity: cart[item.id], price: item.price }));

    const { error } = await supabase.from('orders').insert([
      {
        table_id: tableId,
        items: orderItems,
        total_price: total,
        payment_method: paymentMethod,
        payment_status: paymentMethod === 'online' ? 'paid' : 'pending',
        order_status: 'pending',
      },
    ]);

    if (!error) {
      alert(`🎉 Order placed successfully for Table ${tableId}!`);
      setCart({});
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen text-amber-800 font-medium animate-pulse">Brewing Menu... ☕</div>;

  return (
    <div className="max-w-md mx-auto min-h-screen bg-stone-50 text-stone-900 pb-40 font-sans">
      {/* Dynamic Header banner */}
      <div className="bg-gradient-to-r from-amber-900 to-stone-900 text-stone-100 px-6 pt-8 pb-12 rounded-b-[2.5rem] shadow-xl relative">
        <h1 className="text-3xl font-black tracking-tight font-serif text-amber-100">The Messy Door</h1>
        <p className="text-stone-300 text-xs mt-1 tracking-wider uppercase font-semibold">Premium Crafted Ordering</p>
        <span className="absolute -bottom-4 right-6 bg-amber-500 text-stone-950 font-bold px-4 py-2 rounded-2xl shadow-lg border-2 border-stone-50 text-sm">
          🪑 Table {tableId}
        </span>
      </div>

      {/* Category Horizontal Slider */}
      <div className="flex gap-2 overflow-x-auto px-4 mt-8 pb-3 scrollbar-none">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-300 ${
              selectedCategory === cat ? 'bg-amber-800 text-amber-50 shadow-md transform scale-105' : 'bg-stone-200/70 text-stone-600 hover:bg-stone-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Modern Menu Grid/List */}
      <div className="px-4 mt-4 space-y-4">
        {filteredItems.map((item) => (
          <div key={item.id} className="bg-white p-4 rounded-2xl shadow-sm border border-stone-100 flex justify-between items-center transition-all hover:shadow-md">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">{item.category}</span>
              <h3 className="font-bold text-stone-800 mt-1 text-base">{item.name}</h3>
              <p className="text-stone-900 font-extrabold text-sm mt-0.5">₹{item.price}</p>
            </div>
            
            <div className="flex items-center gap-3 bg-stone-100 p-1 rounded-xl border border-stone-200">
              {cart[item.id] > 0 ? (
                <>
                  <button onClick={() => updateQuantity(item.id, -1)} className="w-8 h-8 flex items-center justify-center font-bold text-stone-700 hover:bg-stone-200 rounded-lg transition-colors">-</button>
                  <span className="font-bold text-sm w-4 text-center text-stone-800">{cart[item.id]}</span>
                  <button onClick={() => updateQuantity(item.id, 1)} className="w-8 h-8 flex items-center justify-center font-bold text-stone-700 hover:bg-stone-200 rounded-lg transition-colors">+</button>
                </>
              ) : (
                <button onClick={() => updateQuantity(item.id, 1)} className="text-xs font-bold text-amber-800 px-4 py-2 hover:bg-stone-200/60 rounded-lg transition-all">
                  ADD TO CART
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modern Fixed Floating Cart Overlay */}
      {calculateTotal() > 0 && (
        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white/80 backdrop-blur-md border-t border-stone-200/60 p-5 shadow-[0_-10px_30px_rgba(0,0,0,0.08)] rounded-t-[2rem] z-50">
          <div className="flex justify-between items-center mb-4 px-1">
            <span className="font-semibold text-stone-500 text-sm">Total Amount</span>
            <span className="text-2xl font-black text-stone-900">₹{calculateTotal()}</span>
          </div>

          <div className="flex gap-2 mb-4 bg-stone-100 p-1 rounded-2xl border border-stone-200/50">
            <button
              onClick={() => setPaymentMethod('online')}
              className={`flex-1 text-center py-2.5 text-xs font-bold rounded-xl transition-all ${paymentMethod === 'online' ? 'bg-amber-800 text-amber-50 shadow-md' : 'text-stone-500'}`}
            >
              💳 Pay Online Now
            </button>
            <button
              onClick={() => setPaymentMethod('cash')}
              className={`flex-1 text-center py-2.5 text-xs font-bold rounded-xl transition-all ${paymentMethod === 'cash' ? 'bg-amber-800 text-amber-50 shadow-md' : 'text-stone-500'}`}
            >
              💵 Pay Cash at Counter
            </button>
          </div>

          <button onClick={placeOrder} className="w-full bg-stone-900 hover:bg-amber-900 text-amber-100 font-bold py-4 px-4 rounded-2xl shadow-xl transition-all transform active:scale-95 text-sm tracking-wide text-center">
            PLACE ORDER & SEND TO KITCHEN
          </button>
        </div>
      )}
    </div>
  );
}