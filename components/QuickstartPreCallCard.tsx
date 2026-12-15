'use client';

import { Button } from './ui/button';
import { UseCaseRequestLink } from './DemoFeedback';

export function QuickstartPreCallCard({
  onBuild,
  onRequestUseCase,
}: {
  onBuild: React.MouseEventHandler<HTMLButtonElement>;
  onRequestUseCase: () => void;
}) {
  return (
    <div className="practice-links">
      <Button variant="ghost" size="sm" onClick={onBuild}>Build Now</Button>
      <UseCaseRequestLink onOpen={onRequestUseCase} />
    </div>
  );
}
