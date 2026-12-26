import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Building2, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';

export default function BusinessProfilePage() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useNotification();
  const [saving, setSaving] = useState(false);
  const [savedProfile, setSavedProfile] = useState(null);

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      legalName: '',
      tradeName: '',
      gstin: '',
      pan: '',
      stateCode: '29',
      entityType: 'proprietorship',
      turnoverCategory: 'msme_44ad',
    },
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .get('/business/profile')
      .then(({ data }) => {
        if (data?.profile) {
          setSavedProfile(data.profile);
          reset({
            legalName: data.profile.legalName || '',
            tradeName: data.profile.tradeName || '',
            gstin: data.profile.gstin || '',
            pan: data.profile.pan || '',
            stateCode: data.profile.stateCode || '29',
            entityType: data.profile.entityType || 'proprietorship',
            turnoverCategory: data.profile.turnoverCategory || 'msme_44ad',
          });
        }
      })
      .catch(() => {});
  }, [isAuthenticated, reset]);

  const onSubmit = async (values) => {
    if (!isAuthenticated) {
      showToast({
        type: 'warning',
        title: 'Sign In Required',
        message: 'Sign in to save your business GSTIN and entity profile.',
      });
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.put('/business/profile', values);
      setSavedProfile(data.profile || values);
      showToast({
        type: 'success',
        title: 'Business Profile Saved',
        message: 'GSTIN and state code defaults updated for your ledger.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save Failed',
        message: getApiErrorMessage(err, 'Unable to save business profile.'),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Business Profile &amp; GSTIN Configuration
          <InfoTooltip termKey="gst_split" />
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="lg:col-span-7 rounded-2xl bg-graphite-light border border-graphite-lighter p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">Legal Entity Name</label>
              <input
                type="text"
                {...register('legalName')}
                placeholder="e.g., Halasangi Enterprises"
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs text-cloud"
              />
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">Trade Name</label>
              <input
                type="text"
                {...register('tradeName')}
                placeholder="Optional brand/trade name"
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs text-cloud"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                GSTIN (15-char)
                <InfoTooltip
                  title="GSTIN (Goods and Services Tax Identification Number)"
                  whatIsIt="15-character state-wise GST registration number; its first two digits indicate the state code."
                  whereToGet="GST registration certificate or GST portal profile."
                />
              </label>
              <input
                type="text"
                maxLength={15}
                {...register('gstin')}
                placeholder="29ABCDE1234F1Z5"
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono uppercase text-cloud"
              />
            </div>

            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                PAN
                <InfoTooltip
                  title="PAN (Permanent Account Number)"
                  whatIsIt="10-character tax identifier issued by the Income Tax Department."
                  whereToGet="PAN card or Income Tax e-filing profile."
                />
              </label>
              <input
                type="text"
                maxLength={10}
                {...register('pan')}
                placeholder="ABCDE1234F"
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono uppercase text-cloud"
              />
            </div>

            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Default State Code
                <InfoTooltip termKey="gst_split" />
              </label>
              <input
                type="text"
                maxLength={2}
                {...register('stateCode')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">Entity Structure</label>
              <select
                {...register('entityType')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs text-cloud"
              >
                <option value="proprietorship">Proprietorship</option>
                <option value="partnership">Partnership / LLP</option>
                <option value="pvt_ltd">Private Limited</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Tax Scheme Category
                <InfoTooltip termKey="44ad" />
              </label>
              <select
                {...register('turnoverCategory')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-sunshine/50 text-xs text-sunshine"
              >
                <option value="msme_44ad">MSME / Presumptive (Sec 58 / 44AD)</option>
                <option value="regular_books">Regular Books of Accounts</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-sunshine text-graphite font-bold text-sm hover:bg-sunshine-hover transition flex items-center justify-center gap-2"
          >
            <Building2 className="w-4 h-4" />
            {saving ? 'Saving Profile...' : 'Save Business Profile'}
          </button>
        </form>

        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-sunshine font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Active Profile Snapshot</span>
            </div>
            <p className="text-cloud font-semibold">
              {savedProfile?.legalName || 'Not saved yet'}
            </p>
            <p className="font-mono text-cloud-muted">
              GSTIN: {savedProfile?.gstin || '—'} • State: {savedProfile?.stateCode || '29'}
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}