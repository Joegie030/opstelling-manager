import { Bus, Home } from 'lucide-react';

export default function ThuisUitLabel({ isThuis }: { isThuis: boolean }) {
  const Icoon = isThuis ? Home : Bus;
  return (
    <span
      className={`text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 ${
        isThuis ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
      }`}
    >
      <Icoon className="w-3.5 h-3.5" aria-hidden="true" />
      {isThuis ? 'Thuis' : 'Uit'}
    </span>
  );
}
