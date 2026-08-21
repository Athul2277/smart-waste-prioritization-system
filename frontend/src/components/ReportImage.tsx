import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveImageUrl } from '../services/api';

interface ReportImageProps {
  path?: string | null;
  alt: string;
  className?: string;
}

export default function ReportImage({ path, alt, className = 'h-48 w-full rounded-xl object-cover' }: ReportImageProps) {
  const [failed, setFailed] = useState(false);
  const url = resolveImageUrl(path);

  if (!url || failed) {
    return (
      <div className={`flex items-center justify-center gap-2 border border-white/10 bg-slate-950/60 text-slate-500 ${className}`}>
        <ImageOff size={20} />
        <span className="text-xs">No image available</span>
      </div>
    );
  }

  return <img src={url} alt={alt} className={className} onError={() => setFailed(true)} loading="lazy" />;
}
