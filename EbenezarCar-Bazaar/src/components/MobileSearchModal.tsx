import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Car,
  ChevronRight,
  ArrowRight,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { getVehicles } from '../services/vehicleApi';

interface MobileSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FORMAT_KSH = (val: any) => {
  if (val === null || val === undefined || isNaN(Number(val)) || Number(val) === 0) {
    return 'Price on Request';
  }
  return `KSh ${Number(val).toLocaleString('en-KE')}`;
};

export const MobileSearchModal: React.FC<MobileSearchModalProps> = ({
  isOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [term, setTerm] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All brands');
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const loadVehicles = async () => {
    try {
      setIsLoading(true);
      setError('');
      const res = await getVehicles({ limit: 150 });
      const list = Array.isArray(res) ? res : res?.data || [];
      setVehicles(list);
    } catch (err: any) {
      console.error('[MobileSearchModal] Failed to load vehicles:', err);
      setError(err?.message || 'Unable to load available vehicles right now.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && vehicles.length === 0) {
      loadVehicles();
    }
  }, [isOpen]);

  // Focus search input and lock background scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const normalizedVehicles = useMemo(() => {
    return vehicles
      .filter((v) => {
        const isSold = Boolean(
          v.isSold ||
            v.status === 'sold' ||
            v.status === 'Sold' ||
            v.status === 'out_of_stock'
        );
        return !isSold;
      })
      .map((v) => {
        const id = v.slug || v._id || v.id;
        const rawTitle = v.name || v.make_model || 'Vehicle';
        const brandName = v.brand || rawTitle.split(' ')[0] || '';
        const modelName = v.model || rawTitle.replace(brandName, '').trim();
        const year = v.modelYear || v.year || '';
        const price = Number(v.price || v.sale_price) || 0;
        const condition = v.condition || 'Foreign Used';
        const fuel = v.fuelType || v.fuel_type || v.fuel || 'Petrol';
        const transmission = v.transmission || 'Automatic';
        const image =
          v.images?.[0] ||
          v.primaryImage ||
          'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=500&auto=format&fit=crop&q=60';
        const bodyType = v.category || v.bodyType || v.body_type || v.type || '';

        return {
          id,
          title: rawTitle,
          brand: brandName,
          model: modelName,
          year,
          price,
          condition,
          fuel,
          transmission,
          image,
          bodyType,
        };
      });
  }, [vehicles]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    normalizedVehicles.forEach((v) => {
      if (v.brand && v.brand.trim()) set.add(v.brand.trim());
    });
    return ['All brands', ...Array.from(set).sort()];
  }, [normalizedVehicles]);

  const matchingVehicles = useMemo(() => {
    const q = term.trim().toLowerCase();
    const isAllBrand = selectedBrand === 'All brands';

    return normalizedVehicles.filter((v) => {
      const fullStr = `${v.title} ${v.brand} ${v.model} ${v.year} ${v.bodyType} ${v.fuel} ${v.transmission}`.toLowerCase();
      const matchesQuery = !q || fullStr.includes(q);
      const matchesBrand =
        isAllBrand ||
        v.brand.toLowerCase() === selectedBrand.toLowerCase() ||
        v.title.toLowerCase().includes(selectedBrand.toLowerCase());
      return matchesQuery && matchesBrand;
    });
  }, [normalizedVehicles, term, selectedBrand]);

  if (!isOpen) return null;

  const handleSelectVehicle = (vId: string) => {
    onClose();
    navigate(`/vehicle/${vId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBrowseAll = () => {
    const params = new URLSearchParams();
    if (term.trim()) {
      params.set('q', term.trim());
      params.set('search', term.trim());
    }
    if (selectedBrand !== 'All brands') {
      params.set('brand', selectedBrand);
    }
    onClose();
    navigate(params.toString() ? `/inventory?${params.toString()}` : '/inventory');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search available vehicles"
      className="fixed inset-0 z-[100] flex flex-col bg-white h-[100dvh] w-full animate-in fade-in duration-200"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-white shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-full overflow-hidden border border-slate-200 bg-white flex items-center justify-center shrink-0">
            <img
              src="/logo.png"
              alt="Ebenezar Car Bazaar"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-brand-primary truncate">
              Ebenezar Car Bazaar
            </p>
            <p className="text-[11px] font-medium text-slate-500 truncate">
              Search In-Stock Vehicles
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 active:scale-95 transition"
          aria-label="Close vehicle search"
        >
          <X className="w-4 h-4" />
          <span>Close</span>
        </button>
      </div>

      {/* Search Input & Brand Chips */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleBrowseAll();
          }}
          className="relative flex items-center"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search Prado, Harrier, Axio, Forester..."
            className="w-full pl-10 pr-9 py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B4DB7] focus:border-transparent"
          />
          {term.length > 0 && (
            <button
              type="button"
              onClick={() => setTerm('')}
              className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-full"
              aria-label="Clear search query"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Horizontal Brand Filter Pills */}
        {availableBrands.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {availableBrands.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBrand(b)}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                  selectedBrand === b
                    ? 'bg-[#0B4DB7] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 bg-slate-50/40">
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0B4DB7]" />
            <p className="text-xs font-semibold">Loading in-stock vehicles...</p>
          </div>
        ) : error ? (
          <div className="py-12 px-4 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="text-sm font-bold text-slate-800">{error}</p>
            <button
              type="button"
              onClick={loadVehicles}
              className="px-4 py-2 rounded-xl bg-[#0B4DB7] text-white text-xs font-bold"
            >
              Try Again
            </button>
          </div>
        ) : matchingVehicles.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Car className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-800">
              No available vehicles match &ldquo;{term || selectedBrand}&rdquo;
            </p>
            <p className="text-xs text-slate-500">
              Clear your filters or browse our full stock list.
            </p>
            {(term || selectedBrand !== 'All brands') && (
              <button
                type="button"
                onClick={() => {
                  setTerm('');
                  setSelectedBrand('All brands');
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B4DB7]"
              >
                Reset Search
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 px-1">
              <span>{matchingVehicles.length} vehicles in stock</span>
              <span>Tap a vehicle for details</span>
            </div>

            {matchingVehicles.map((car) => (
              <button
                key={car.id}
                type="button"
                onClick={() => handleSelectVehicle(car.id)}
                className="w-full text-left p-2.5 rounded-2xl bg-white border border-slate-200 shadow-2xs hover:border-[#0B4DB7]/50 active:scale-[0.99] transition-all flex items-center gap-3"
              >
                <div className="w-20 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200/70">
                  <img
                    src={car.image}
                    alt={car.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 truncate">
                    {car.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                    {[car.year, car.fuel, car.transmission].filter(Boolean).join(' • ')}
                  </p>
                  <p className="text-xs font-black text-[#0B4DB7] mt-1">
                    {FORMAT_KSH(car.price)}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
              </button>
            ))}
          </>
        )}
      </div>

      {/* Bottom Safe-Area Action Bar */}
      <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 bg-white flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          Browse Homepage
        </button>
        <button
          type="button"
          onClick={handleBrowseAll}
          className="flex-1 py-2.5 px-3 rounded-xl bg-[#0B4DB7] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
        >
          <span>View All Stock</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
