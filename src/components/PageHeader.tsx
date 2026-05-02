import { ReactNode } from "react";
import PageTutorial from "./PageTutorial";

export default function PageHeader({
  title,
  description,
  actions,
  tutorialId,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  tutorialId?: string;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 sm:gap-4 mb-3 md:mb-8">
      <div className="flex items-start justify-between w-full sm:w-auto gap-3">
        <div>
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight">{title}</h1>
          {description && <p className="text-sm md:text-base text-muted-foreground mt-1 hidden sm:block">{description}</p>}
        </div>
        {tutorialId && <PageTutorial tutorialId={tutorialId} />}
      </div>
      {actions && <div className="flex flex-wrap gap-2 w-full sm:w-auto">{actions}</div>}
    </div>
  );
}
