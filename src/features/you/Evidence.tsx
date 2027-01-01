import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { CLINICAL_COPY, EVIDENCE_GRADE_NOTE, GRADE_NOTE, GRADES, REFERENCES } from '../../domain/catalog';
import { Card } from '../../ui/components/ui';

export function Evidence() {
  return (
    <div className="mx-auto max-w-[760px] space-y-6">
      <Link to="/you" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text">
        <ChevronLeft size={18} aria-hidden="true" />
        You
      </Link>

      <header>
        <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">Evidence and references</h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">
          What the plan is based on, how strong the evidence is, and what Somnia cannot do.
        </p>
      </header>

      <Card className="space-y-3 text-[15px]">
        <p className="text-ink">{CLINICAL_COPY.disclaimerShort}</p>
        <p className="text-ink-muted">{CLINICAL_COPY.disclaimerFollow}</p>
        <p className="text-ink-muted">
          Somnia does not measure REM sleep, sleep stages, or blood oxygen. Your REM-support score is a behavioral
          composite based on self-reported sleep and logged events, not a clinical measurement.
        </p>
        <p className="text-ink-muted">{CLINICAL_COPY.insomniaNote}</p>
        <p className="text-sm text-ink-muted">{CLINICAL_COPY.aboutReviewNote}</p>
      </Card>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">Evidence grades</h2>
        <ul className="space-y-2 text-[15px]">
          <li className="text-ink">
            <span className="font-semibold">A</span> · {GRADES.A}
          </li>
          <li className="text-ink">
            <span className="font-semibold">B</span> · {GRADES.B}
          </li>
          <li className="text-ink">
            <span className="font-semibold">C</span> · {GRADES.C}
          </li>
        </ul>
        <p className="text-sm text-ink-muted">{EVIDENCE_GRADE_NOTE}</p>
        <p className="text-sm text-ink-muted">{GRADE_NOTE}</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-ink">References</h2>
        <ol className="space-y-4">
          {REFERENCES.map((ref) => (
            <li key={ref.id} id={`ref-${ref.id.toLowerCase()}`} className="scroll-mt-6 rounded-lg border border-line bg-surface p-4">
              <p className="font-mono text-xs font-semibold text-primary-text">{ref.id}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{ref.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="border-t border-line pt-4 text-xs text-ink-muted">
        <p>
          Content self-reviewed on {new Date().getFullYear()}. Not externally clinically reviewed. This app is
          educational and does not replace advice from a qualified clinician.
        </p>
      </footer>
    </div>
  );
}
