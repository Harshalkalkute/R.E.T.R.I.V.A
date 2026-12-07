import React, { useState, useRef } from 'react';
import { 
  X, 
  MapPin, 
  Sparkles, 
  Loader2, 
  AlertCircle, 
  Camera, 
  Trash2, 
  Plus 
} from 'lucide-react';
import type { Category, ItemReport, ItemType, User } from '../types/index.ts';
import { extractImageFeatures } from '../services/api.ts';
import { uploadItemImageToStorage } from '../lib/supabase.ts';

interface ReportModalProps {
  initialType?: ItemType;
  currentUser: User;
  onClose: () => void;
  onSubmit: (report: Partial<ItemReport>) => Promise<void>;
  categories: Category[];
  editingItem?: ItemReport | null;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  initialType = 'lost',
  currentUser,
  onClose,
  onSubmit,
  categories,
  editingItem,
}) => {
  const [type, setType] = useState<ItemType>(editingItem?.type || initialType);
  const [title, setTitle] = useState(editingItem?.title || '');
  const [category, setCategory] = useState<Category>(editingItem?.category || 'Electronics');
  const [brand, setBrand] = useState(editingItem?.brand || '');
  const [color, setColor] = useState(editingItem?.color || '');
  const [description, setDescription] = useState(editingItem?.description || '');
  const [date, setDate] = useState(editingItem?.date || new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(editingItem?.time || '');
  const [city, setCity] = useState(editingItem?.location.city || 'New York');
  const [area, setArea] = useState(editingItem?.location.area || '');
  const [address, setAddress] = useState(editingItem?.location.address || '');
  const [landmark, setLandmark] = useState(editingItem?.location.landmark || '');
  const [images, setImages] = useState<string[]>(editingItem?.images || []);
  const [distinctiveFeatures, setDistinctiveFeatures] = useState<string[]>(editingItem?.distinctiveFeatures || []);
  const [newFeature, setNewFeature] = useState('');
  const [secretIdentifiers, setSecretIdentifiers] = useState(editingItem?.secretIdentifiers || '');
  const [reward, setReward] = useState(editingItem?.reward || '');
  const [holdingStatus, setHoldingStatus] = useState<'with_finder' | 'with_security' | 'police_station' | 'lost_and_found_office'>(editingItem?.holdingStatus || 'with_finder');
  const [showPhone, setShowPhone] = useState(editingItem?.userContact.showPhone || false);
  const [phone, setPhone] = useState(editingItem?.userContact.phone || currentUser.phone || '');

  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingImage(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const uploadedUrl = await uploadItemImageToStorage(file, type);
        setImages(prev => [...prev, uploadedUrl]);
      }
    } catch (err: any) {
      console.error('Image upload error:', err);
      setError('Could not process some images. Please try again.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAIAnalyzeImage = async () => {
    if (images.length === 0) {
      setError('Please upload at least one photo first to analyze.');
      return;
    }
    setError(null);
    setAnalyzingImage(true);

    try {
      const result = await extractImageFeatures(images[0], description);
      if (result.title && !title) setTitle(result.title);
      if (result.category) setCategory(result.category);
      if (result.brand && !brand) setBrand(result.brand);
      if (result.color && !color) setColor(result.color);
      if (result.distinctiveFeatures && result.distinctiveFeatures.length > 0) {
        setDistinctiveFeatures(prev => Array.from(new Set([...prev, ...(result.distinctiveFeatures || [])])));
      }
      if (result.visualDescription && !description) {
        setDescription(result.visualDescription);
      }
    } catch (err: any) {
      console.error('Feature analysis error:', err);
      setError('Auto-fill analysis could not complete. You can still enter details manually.');
    } finally {
      setAnalyzingImage(false);
    }
  };

  const handleAddFeature = () => {
    if (!newFeature.trim()) return;
    setDistinctiveFeatures(prev => [...prev, newFeature.trim()]);
    setNewFeature('');
  };

  const handleRemoveFeature = (idx: number) => {
    setDistinctiveFeatures(prev => prev.filter((_, i) => i !== idx));
  };

  const handleRemoveImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !area.trim()) {
      setError('Please complete the title, description, and location area fields.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        type,
        title,
        category,
        brand,
        color: color || 'Unspecified',
        description,
        location: {
          address: address || `${area}, ${city}`,
          city,
          area,
          landmark,
        },
        date,
        time,
        images: images.length > 0 ? images : [
          type === 'lost' 
            ? 'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=800&q=80'
            : 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=800&q=80'
        ],
        distinctiveFeatures,
        secretIdentifiers,
        reward: type === 'lost' ? reward : undefined,
        holdingStatus: type === 'found' ? holdingStatus : undefined,
        userId: currentUser.id,
        userContact: {
          name: currentUser.name,
          email: currentUser.email,
          phone,
          showPhone,
        },
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl my-auto rounded-2xl bg-[#0f1624] border border-white/[0.08] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#0c121e]">
          <h2 className="text-base font-semibold text-white">
            {editingItem ? 'Edit Report' : (type === 'lost' ? 'Report a Lost Item' : 'Report a Found Item')}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Segmented Type Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-white/[0.03] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setType('lost')}
              className={`py-2 rounded-md font-medium transition-colors cursor-pointer ${
                type === 'lost'
                  ? 'bg-white/[0.1] text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              I Lost an Item
            </button>
            <button
              type="button"
              onClick={() => setType('found')}
              className={`py-2 rounded-md font-medium transition-colors cursor-pointer ${
                type === 'found'
                  ? 'bg-sky-500/15 text-sky-300 shadow-sm border border-sky-500/20'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              I Found an Item
            </button>
          </div>

          {/* Photos & AI Auto-Fill */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-medium text-slate-300">
                Item Photos
              </label>
              {images.length > 0 && (
                <button
                  type="button"
                  onClick={handleAIAnalyzeImage}
                  disabled={analyzingImage}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.1] text-sky-300 border border-white/[0.08] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {analyzingImage ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Analyzing photo...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" />
                      Auto-Fill with AI Vision
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Dropzone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border border-dashed border-white/[0.14] hover:border-white/[0.24] rounded-xl p-5 text-center bg-white/[0.02] hover:bg-white/[0.04] transition-colors cursor-pointer group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleImageUpload}
              />
              {uploadingImage ? (
                <div className="py-2 space-y-1.5">
                  <Loader2 className="w-6 h-6 mx-auto rounded-lg text-sky-400 animate-spin" />
                  <p className="text-xs font-medium text-sky-300">Uploading to Supabase Storage...</p>
                </div>
              ) : (
                <>
                  <div className="w-9 h-9 mx-auto rounded-lg bg-white/[0.04] flex items-center justify-center text-slate-400 group-hover:text-slate-200">
                    <Camera className="w-4 h-4" />
                  </div>
                  <p className="mt-2 text-xs font-medium text-slate-300">
                    Click to upload photographs
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    PNG, JPG up to 10MB • Saved to permanent storage
                  </p>
                </>
              )}
            </div>

            {images.length > 0 && (
              <div className="flex gap-2 overflow-x-auto py-1">
                {images.map((img, idx) => (
                  <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-white/[0.08] shrink-0 group">
                    <img src={img} alt="preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveImage(idx);
                      }}
                      className="absolute top-1 right-1 p-1 rounded bg-black/70 text-slate-400 hover:text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-slate-300 font-medium mb-1">
                Item Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Apple iPhone 15 Pro (Natural Titanium)"
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white focus:border-sky-500/50 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Brand / Model
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Apple, Bellroy, Sony"
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Color
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g. Titanium Grey, Brown"
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Date *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white focus:border-sky-500/50 focus:outline-none"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-300 font-medium mb-1">
                Detailed Description *
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Describe condition, contents, stickers, or where the item was lost or found..."
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Location Fields */}
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
            <div className="flex items-center gap-1.5 font-medium text-slate-200">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>Location Details</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-slate-400 mb-1">City *</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="New York"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white focus:border-sky-500/50 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">District / Area *</label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Midtown Manhattan"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white focus:border-sky-500/50 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Landmark</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Grand Central Terminal"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white focus:border-sky-500/50 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Street Address or Spot</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 89 E 42nd St, near dining concourse"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white focus:border-sky-500/50 focus:outline-none"
              />
            </div>
          </div>

          {/* Distinctive Features */}
          <div className="space-y-1.5">
            <label className="block font-medium text-slate-300">
              Distinctive Markings & Features
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newFeature}
                onChange={(e) => setNewFeature(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddFeature();
                  }
                }}
                placeholder="e.g. 'Scratch on speaker', 'Polaroid in pocket'..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddFeature}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 border border-white/[0.08] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {distinctiveFeatures.map((feat, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-md text-[11px] bg-white/[0.04] border border-white/[0.08] text-slate-300 flex items-center gap-1.5"
                >
                  {feat}
                  <button
                    type="button"
                    onClick={() => handleRemoveFeature(idx)}
                    className="hover:text-rose-400"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Secret Verification Note / Reward */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Private Verification Note (Kept Secret)
              </label>
              <input
                type="text"
                value={secretIdentifiers}
                onChange={(e) => setSecretIdentifiers(e.target.value)}
                placeholder="e.g. Serial ending in 904, specific engraving"
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
              />
              <p className="text-[10px] text-slate-500 mt-1">
                Only visible to you. Used to verify claim validity.
              </p>
            </div>

            {type === 'lost' ? (
              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Optional Reward Offer
                </label>
                <input
                  type="text"
                  value={reward}
                  onChange={(e) => setReward(e.target.value)}
                  placeholder="e.g. $100 Cash Reward"
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Current Safe Keeping Status
                </label>
                <select
                  value={holdingStatus}
                  onChange={(e) => setHoldingStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white focus:border-sky-500/50 focus:outline-none"
                >
                  <option value="with_finder">Safe in my personal possession</option>
                  <option value="with_security">Handed to Venue / Building Security</option>
                  <option value="lost_and_found_office">Turned in to Transit Lost & Found</option>
                  <option value="police_station">Deposited at Local Police Precinct</option>
                </select>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg font-medium bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                editingItem ? 'Save Changes' : (type === 'lost' ? 'Publish Lost Report' : 'Publish Found Report')
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
