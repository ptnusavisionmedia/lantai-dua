import { showroomWhatsappText } from '@lantai-dua/shared/reservation';
import { formatWhatsapp, whatsappLink } from '@lantai-dua/shared/whatsapp';
import { buttonClasses } from '../button';

/** Tombol Chat WhatsApp dengan pesan pembuka, dan nomornya (desain 1C-4 §5.9). */
export function WhatsappButton({ whatsapp }: { whatsapp: string | null }) {
  if (!whatsapp) return null;
  const href = `${whatsappLink(whatsapp)}?text=${encodeURIComponent(showroomWhatsappText())}`;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses('primary')}>
        Chat WhatsApp
      </a>
      <span className="text-ink-muted tabular-nums">{formatWhatsapp(whatsapp)}</span>
    </div>
  );
}
