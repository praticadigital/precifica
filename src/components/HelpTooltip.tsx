import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface HelpTooltipProps {
  content: React.ReactNode;
  title?: string;
  className?: string;
}

export default function HelpTooltip({ content, title, className }: HelpTooltipProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button 
          type="button" 
          className={cn("text-muted-foreground/60 hover:text-primary transition-colors flex-shrink-0 cursor-help outline-none ring-0", className)}
          aria-label="Informação adicional"
        >
          <Info className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4 shadow-xl border-primary/20 bg-background/95 backdrop-blur-sm z-[110]" align="start" sideOffset={8}>
        {title && (
          <div className="font-bold text-sm mb-2 text-foreground flex items-center gap-2 border-b border-border/50 pb-2">
            <Info className="h-4 w-4 text-primary" />
            {title}
          </div>
        )}
        <div className="text-xs text-muted-foreground leading-relaxed">
          {content}
        </div>
      </PopoverContent>
    </Popover>
  );
}
