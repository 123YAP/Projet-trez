import { useState, useEffect } from 'react';
import { 
  Tag, 
  Plus, 
  Trash2, 
  Edit2,
  X,
  Check,
  ChevronRight,
  BarChart2
} from 'lucide-react';
import type { Category } from '../types';
import { CategoryStats } from './CategoryStats';

import { API_BASE } from '../config';

const CATEGORY_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e',
];

export function CategoriesManager() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'depense' as 'recette' | 'depense',
    color: CATEGORY_COLORS[0],
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/categories`);
      const data = await response.json();
      setCategories(data.categories || []);
    } catch (err) {
      console.error('Erreur:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.name.trim()) return;

    try {
      const response = await fetch(`${API_BASE}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        await fetchCategories();
        setShowNew(false);
        resetForm();
      }
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const handleUpdate = async (id: number) => {
    if (!formData.name.trim()) return;

    try {
      const response = await fetch(`/api/categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        await fetchCategories();
        setEditingId(null);
        resetForm();
      }
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Supprimer cette catégorie ?')) return;

    try {
      const response = await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await fetchCategories();
      }
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const startEdit = (cat: Category, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(cat.id);
    setFormData({
      name: cat.name,
      type: cat.type,
      color: cat.color,
    });
  };

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'depense',
      color: CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)],
    });
  };

  // Si une catégorie est sélectionnée, afficher ses stats
  if (selectedCategory) {
    return (
      <CategoryStats 
        category={selectedCategory} 
        onBack={() => setSelectedCategory(null)} 
      />
    );
  }

  const recetteCategories = categories.filter(c => c.type === 'recette');
  const depenseCategories = categories.filter(c => c.type === 'depense');

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold mb-2">
            <span className="gradient-text">Catégories</span>
          </h1>
          <p className="text-slate-400">
            {categories.length} catégorie{categories.length > 1 ? 's' : ''} • Clique sur une catégorie pour voir ses stats
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowNew(true);
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nouvelle catégorie
        </button>
      </div>

      {/* New category form */}
      {showNew && (
        <div className="glass rounded-xl p-4 mb-6 animate-slide-up">
          <div className="flex items-center gap-4 flex-wrap">
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Nom de la catégorie"
              className="flex-1 min-w-48 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:border-primary-500/50"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            />
            
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as 'recette' | 'depense' })}
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:border-primary-500/50"
            >
              <option value="depense">Dépense</option>
              <option value="recette">Recette</option>
            </select>
            
            <div className="flex gap-1">
              {CATEGORY_COLORS.slice(0, 8).map((color) => (
                <button
                  key={color}
                  onClick={() => setFormData({ ...formData, color })}
                  className={`w-6 h-6 rounded transition-transform ${
                    formData.color === color ? 'scale-110 ring-2 ring-white/30' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            
            <button
              onClick={handleCreate}
              className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors"
            >
              <Check className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowNew(false)}
              className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="glass rounded-xl p-12 text-center">
          <p className="text-slate-400">Chargement...</p>
        </div>
      ) : categories.length === 0 ? (
        <div className="glass rounded-xl p-12 text-center">
          <Tag className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 mb-2">Aucune catégorie créée</p>
          <p className="text-sm text-slate-600">
            Crée des catégories pour organiser tes transactions
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Dépenses */}
          {depenseCategories.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-red-400 uppercase tracking-wider mb-3 px-1 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-400" />
                Dépenses ({depenseCategories.length})
              </h3>
              <div className="glass rounded-xl divide-y divide-slate-800/50">
                {depenseCategories.map((cat) => (
                  <div key={cat.id}>
                    {editingId === cat.id ? (
                      <div className="p-4 flex items-center gap-4">
                        <div 
                          className="w-4 h-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: formData.color }}
                        />
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:border-primary-500/50"
                          autoFocus
                          onKeyDown={(e) => e.key === 'Enter' && handleUpdate(cat.id)}
                        />
                        <div className="flex gap-1">
                          {CATEGORY_COLORS.slice(0, 6).map((color) => (
                            <button
                              key={color}
                              onClick={() => setFormData({ ...formData, color })}
                              className={`w-5 h-5 rounded transition-transform ${
                                formData.color === color ? 'scale-110 ring-2 ring-white/30' : ''
                              }`}
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                        <button
                          onClick={() => handleUpdate(cat.id)}
                          className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setSelectedCategory(cat)}
                        className="w-full p-4 flex items-center gap-4 hover:bg-slate-800/30 transition-colors text-left group"
                      >
                        <div 
                          className="w-4 h-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="flex-1 text-slate-200 group-hover:text-white transition-colors">
                          {cat.name}
                        </span>
                        <BarChart2 className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
                        <button
                          onClick={(e) => startEdit(cat, e)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(cat.id, e)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recettes */}
          {recetteCategories.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-emerald-400 uppercase tracking-wider mb-3 px-1 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                Recettes ({recetteCategories.length})
              </h3>
              <div className="glass rounded-xl divide-y divide-slate-800/50">
                {recetteCategories.map((cat) => (
                  <div key={cat.id}>
                    {editingId === cat.id ? (
                      <div className="p-4 flex items-center gap-4">
                        <div 
                          className="w-4 h-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: formData.color }}
                        />
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:border-primary-500/50"
                          autoFocus
                          onKeyDown={(e) => e.key === 'Enter' && handleUpdate(cat.id)}
                        />
                        <div className="flex gap-1">
                          {CATEGORY_COLORS.slice(0, 6).map((color) => (
                            <button
                              key={color}
                              onClick={() => setFormData({ ...formData, color })}
                              className={`w-5 h-5 rounded transition-transform ${
                                formData.color === color ? 'scale-110 ring-2 ring-white/30' : ''
                              }`}
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                        <button
                          onClick={() => handleUpdate(cat.id)}
                          className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setSelectedCategory(cat)}
                        className="w-full p-4 flex items-center gap-4 hover:bg-slate-800/30 transition-colors text-left group"
                      >
                        <div 
                          className="w-4 h-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="flex-1 text-slate-200 group-hover:text-white transition-colors">
                          {cat.name}
                        </span>
                        <BarChart2 className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
                        <button
                          onClick={(e) => startEdit(cat, e)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(cat.id, e)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
