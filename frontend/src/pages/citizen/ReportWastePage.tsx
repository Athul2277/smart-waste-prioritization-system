import { useMemo, useState } from 'react';
import { UploadCloud, MapPin, Sparkles, ShieldCheck, Loader2, XCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { reportService } from '../../services/api';
import { addMyReportId } from '../../utils/storage';

const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export default function ReportWastePage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [nearSchool, setNearSchool] = useState(false);
  const [nearHospital, setNearHospital] = useState(false);
  const [nearMarket, setNearMarket] = useState(false);
  const [crowdedArea, setCrowdedArea] = useState(false);

  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0];
    if (!nextFile) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(nextFile.type)) {
      setError('Please upload a PNG, JPG, or WEBP image.');
      return;
    }
    if (nextFile.size > MAX_FILE_SIZE_BYTES) {
      setError('Image must be 10MB or smaller.');
      return;
    }
    setError(null);
    setResult(null);
    setFile(nextFile);
    setPreview(URL.createObjectURL(nextFile));
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser.");
      return;
    }

  setGettingLocation(true);

  navigator.geolocation.getCurrentPosition(
    (position) => {
      setLatitude(position.coords.latitude.toString());
      setLongitude(position.coords.longitude.toString());

      toast.success("Location detected successfully.");

      setGettingLocation(false);
    },
    () => {
      toast.error("Unable to access your location.");
      setGettingLocation(false);
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    }
  );
};

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError('Please choose an image first.');
      toast.error('Please choose an image first.');
      return;
    }

    if (!latitude || !longitude) {
      setError('Please provide latitude and longitude before submitting.');
      toast.error('Please provide latitude and longitude before submitting.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    const formData = new FormData();
    formData.append('file', file);
    if (latitude) formData.append('latitude', latitude);
    if (longitude) formData.append('longitude', longitude);
    if (notes) formData.append('notes', notes);
    formData.append('context_school', String(nearSchool));
    formData.append('context_hospital', String(nearHospital));
    formData.append('context_market', String(nearMarket));
    formData.append('context_crowded', String(crowdedArea));

    try {
      const data = await reportService.submit(formData);
      setResult(data);
      if (typeof data?.id === 'number') {
        addMyReportId(data.id);
      }
      toast.success('Report submitted successfully.');
    } catch (error: unknown) {
      const nextMessage = error && typeof error === 'object' && 'response' in error && error.response && typeof error.response === 'object' && 'data' in error.response && error.response.data && typeof error.response.data === 'object' && 'detail' in error.response.data
        ? String(error.response.data.detail)
        : 'Unable to submit report right now. Please try again.';
      setError(nextMessage);
      toast.error(nextMessage);
    } finally {
      setLoading(false);
    }
  };

  const summary = useMemo(() => {
    if (!result) return null;
    return [
      { label: 'Detected category', value: result.detected_category },
      { label: 'Cleanup load', value: result.cleanup_load },
      { label: 'Priority level', value: result.priority_level },
      { label: 'Priority %', value: result.priority_percentage },
      { label: 'Confidence', value: result.confidence_summary },
      { label: 'Report ID', value: result.id },
    ];
  }, [result]);

  const isDuplicateMerge = typeof result?.merged_report_count === 'number' && (result.merged_report_count as number) > 1;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6">
        <div className="mb-4 flex items-center gap-3">
          <Sparkles className="text-emerald-400" />
          <h2 className="text-2xl font-semibold text-white">Report Waste</h2>
        </div>
        <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1.3fr_0.9fr]">
          <div className="space-y-4">
            <label className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-400/40 bg-emerald-500/10 p-8 text-center transition hover:border-emerald-300">
              <input type="file" accept="image/*" className="hidden" onChange={onFileChange} />
              <UploadCloud className="mx-auto mb-4 text-emerald-400" size={40} />
              <p className="text-lg font-medium text-white">Drop or select an image</p>
              <p className="mt-2 text-sm text-slate-400">PNG, JPG, WEBP up to 10MB</p>
            </label>
            {preview ? (
              <div className="space-y-2 rounded-2xl border border-white/10 bg-slate-950/60 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-white">Image preview</p>
                  <button type="button" onClick={() => {setFile(null); setPreview(null); setResult(null); setError(null); }} className="flex items-center gap-1 text-sm text-slate-400 hover:text-white">
                    <XCircle size={16} /> Remove
                  </button>
                </div>
                <img src={preview} alt="Preview" className="h-64 w-full rounded-2xl object-cover" />
              </div>
            ) : null}
            {error ? <p className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
            <label className="block text-sm text-slate-400">
              <span className="mb-2 block">Notes</span>
              <textarea
                aria-label="Optional notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={4}
                placeholder="Optional notes about the waste site"
                className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-slate-200 outline-none focus:border-emerald-400/60"
              />
            </label>
          </div>
          <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/70 p-5">
            <div className="flex items-center gap-2 text-emerald-400">
              <MapPin size={18} />
              <span className="font-medium">Location</span>
            </div>
            <button
  type="button"
  onClick={getCurrentLocation}
  disabled={gettingLocation}
  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-800 px-4 py-3 text-white transition hover:bg-slate-700 disabled:opacity-60"
>
  {gettingLocation ? (
    <>
      <Loader2 className="animate-spin" size={18} />
      Detecting Location...
    </>
  ) : (
    <>
      <MapPin size={18} />
      Use My Current Location
    </>
  )}
</button>

{latitude && longitude && (
  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
    <p className="font-medium">✓ Location detected successfully</p>
    <p className="mt-1 text-xs">
      Latitude: {latitude}
      <br />
      Longitude: {longitude}
    </p>
  </div>
)}
<div className="rounded-xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
  <p className="text-sm font-medium text-white">
    Location Context
  </p>

  <label className="flex items-center gap-2 text-sm text-slate-300">
    <input
      type="checkbox"
      checked={nearSchool}
      onChange={(e) => setNearSchool(e.target.checked)}
    />
    Near School / College
  </label>

  <label className="flex items-center gap-2 text-sm text-slate-300">
    <input
      type="checkbox"
      checked={nearHospital}
      onChange={(e) => setNearHospital(e.target.checked)}
    />
    Near Hospital
  </label>

  <label className="flex items-center gap-2 text-sm text-slate-300">
    <input
      type="checkbox"
      checked={nearMarket}
      onChange={(e) => setNearMarket(e.target.checked)}
    />
    Near Market
  </label>

  <label className="flex items-center gap-2 text-sm text-slate-300">
    <input
      type="checkbox"
      checked={crowdedArea}
      onChange={(e) => setCrowdedArea(e.target.checked)}
    />
    Crowded Area
  </label>
</div>
            <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-70">
              {loading ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />} 
              {loading ? 'Submitting…' : 'Submit Report'}
            </button>
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-sm text-slate-300">
              <div className="mb-2 flex items-center gap-2 text-emerald-400">
                <ShieldCheck size={16} />
                <span>AI analysis result</span>
              </div>
              {summary ? (
                <div className="space-y-2">
                  {isDuplicateMerge ? (
                    <div className="mb-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                      This matches a report already logged nearby — we merged it in and boosted its priority instead of creating a duplicate.
                    </div>
                  ) : null}
                  {summary.map((item) => (
                    <div key={item.label} className="flex items-center justify-between gap-3">
                      <span>{item.label}</span>
                      <span className="font-semibold text-white">{String(item.value ?? '—')}</span>
                    </div>
                  ))}
                  <a href="/history" className="mt-2 inline-block text-sm font-medium text-emerald-400 hover:text-emerald-300">
                    View this report in your history →
                  </a>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-400">
                  <CheckCircle2 size={16} />
                  <span>Upload a photo to receive the backend analysis response.</span>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
