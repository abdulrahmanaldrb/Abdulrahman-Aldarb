// components/ProfileCompletionModal.tsx
import * as React from 'react';

import { IK_PRIVATE_KEY, IK_URL_ENDPOINT } from '../constants';
import { useApp } from '../context/AppContext';

interface Props {
  onSave: (data: { displayName?: string; firstName?: string; lastName?: string; phone?: string; address?: string; photoURL?: string; }) => Promise<void>;
  onClose: () => void;
  defaultValues?: Partial<{ displayName: string; firstName: string; lastName: string; phone: string; address: string; photoURL: string; }>;
}

const ProfileCompletionModal: React.FC<Props> = ({ onSave, onClose, defaultValues }) => {
  const [displayName, setDisplayName] = React.useState(defaultValues?.displayName || '');
  const [firstName, setFirstName] = React.useState(defaultValues?.firstName || '');
  const [lastName, setLastName] = React.useState(defaultValues?.lastName || '');
  const [phone, setPhone] = React.useState(defaultValues?.phone || '');
  const [address, setAddress] = React.useState(defaultValues?.address || '');
  const [photoURL, setPhotoURL] = React.useState(defaultValues?.photoURL || '');
  const [file, setFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [warning, setWarning] = React.useState<string | null>(null);

  // ImageKit Credentials State
  // Use constants as default if available
  const [ikPrivateKey, setIkPrivateKey] = React.useState(localStorage.getItem('IK_PRIVATE_KEY') || IK_PRIVATE_KEY || '');
  const [ikUrlEndpoint, setIkUrlEndpoint] = React.useState(localStorage.getItem('IK_URL_ENDPOINT') || IK_URL_ENDPOINT || '');
  const [showIkSettings, setShowIkSettings] = React.useState(false);

  const { t } = useApp();

  const handleSaveIkSettings = () => {
    localStorage.setItem('IK_PRIVATE_KEY', ikPrivateKey);
    localStorage.setItem('IK_URL_ENDPOINT', ikUrlEndpoint);
    setShowIkSettings(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      let finalPhoto = photoURL;
      if (file) {
        // Try ImageKit upload first
        if (ikPrivateKey) {
          try {
            const { uploadImageToImageKit } = await import('../services/imageKitService');
            const result = await uploadImageToImageKit(file, undefined, '/profiles');
            finalPhoto = result.url;
          } catch (ikError: any) {
            console.error("ImageKit upload failed:", ikError);
            setWarning(t('profile.error.uploadFailed', { error: ikError.message }));
            // Fallback to local if needed, or just fail
          }
        } else {
          setWarning(t('profile.error.configureImageKit'));
          setSaving(false);
          return;
        }
      }
      await onSave({ displayName, firstName, lastName, phone, address, photoURL: finalPhoto || undefined });
      onClose();
    } catch (err: any) {
      setError(err.message || t('profile.error.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{t('profile.completionTitle')}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('profile.completionDesc')}</p>
          </div>
          <button onClick={() => setShowIkSettings(!showIkSettings)} className="text-xs text-blue-600 hover:underline">
            {showIkSettings ? t('profile.hideImageSettings') : t('profile.imageSettings')}
          </button>
        </div>

        {showIkSettings && (
          <div className="p-4 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 space-y-3">
            <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">{t('profile.imageKitSettings')}</h3>
            <div>
              <label className="block text-xs mb-1">{t('profile.privateKey')}</label>
              <input type="password" value={ikPrivateKey} onChange={e => setIkPrivateKey(e.target.value)} className="w-full text-xs p-2 rounded border" placeholder="private_..." />
            </div>
            <div>
              <label className="block text-xs mb-1">{t('profile.urlEndpoint')}</label>
              <input type="text" value={ikUrlEndpoint} onChange={e => setIkUrlEndpoint(e.target.value)} className="w-full text-xs p-2 rounded border" placeholder="https://ik.imagekit.io/..." />
            </div>
            <button type="button" onClick={handleSaveIkSettings} className="text-xs bg-green-600 text-white px-3 py-1 rounded">{t('profile.saveSettings')}</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {error && <div className="text-red-600 text-sm bg-red-500/10 p-2 rounded">{error}</div>}
          {warning && <div className="text-yellow-700 text-sm bg-yellow-500/10 p-2 rounded">{warning}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm mb-1">{t('profile.displayName')}</label>
              <input value={displayName} onChange={e => setDisplayName(e.target.value)} className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 border border-gray-300 dark:border-gray-600" />
            </div>
            <div>
              <label className="block text-sm mb-1">{t('profile.firstName')}</label>
              <input value={firstName} onChange={e => setFirstName(e.target.value)} className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 border border-gray-300 dark:border-gray-600" />
            </div>
            <div>
              <label className="block text-sm mb-1">{t('profile.lastName')}</label>
              <input value={lastName} onChange={e => setLastName(e.target.value)} className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 border border-gray-300 dark:border-gray-600" />
            </div>
            <div>
              <label className="block text-sm mb-1">{t('profile.phone')}</label>
              <input value={phone} onChange={e => setPhone(e.target.value)} className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 border border-gray-300 dark:border-gray-600" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm mb-1">{t('profile.address')}</label>
              <input value={address} onChange={e => setAddress(e.target.value)} className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 border border-gray-300 dark:border-gray-600" />
            </div>
            <div>
              <label className="block text-sm mb-1">{t('profile.photoUrl')}</label>
              <input value={photoURL} onChange={e => setPhotoURL(e.target.value)} placeholder="https://ik.imagekit.io/..." className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 border border-gray-300 dark:border-gray-600" />
            </div>
            <div>
              <label className="block text-sm mb-1">{t('profile.uploadPhoto')}</label>
              <input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] || null)} className="w-full text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-2 bg-gray-200 dark:bg-gray-700 rounded text-sm">{t('profile.cancel')}</button>
            <button disabled={saving} className="px-3 py-2 bg-blue-600 text-white rounded text-sm disabled:opacity-50">{saving ? t('profile.saving') : t('profile.save')}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileCompletionModal;
