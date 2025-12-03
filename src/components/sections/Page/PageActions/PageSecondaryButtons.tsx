"use client";

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui";
import { PageButton } from "./PageButton";
import type { PageAction } from "./PageButton";
import { ChevronDown } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

export interface SecondaryActionButtonProps {
  subheading?: string;
  actions: PageAction[];
}

export function SecondaryActionButtons({
  actions,
  subheading,
}: SecondaryActionButtonProps) {
  const [open, setOpen] = useState(false);
  const handleOpen = useCallback((open: boolean) => setOpen(open), []);
  const actionsList = useMemo(() => actions.slice(1), [actions]);

  if (actions.length === 1) {
    return <PageButton variant="secondary" {...actions[0]} />;
  }

  return (
    <div className="inline-flex gap-0.5 items-center">
      <PageButton variant="secondary" {...actions[0]} />
      <DropdownMenu onOpenChange={handleOpen}>
        <DropdownMenuTrigger>
          <Button variant="secondary" asChild>
            <div id="NextHIS-SecondaryButtons-DropdownTrigger">
              <ChevronDown
                className={`${
                  open ? "rotate-180" : "rotate-0"
                } transition-transform duration-200`}
              />
            </div>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {subheading && (
            <>
              <DropdownMenuLabel>{subheading}</DropdownMenuLabel>
              <DropdownMenuSeparator />
            </>
          )}
          {actionsList.map((action) => (
            <DropdownMenuItem key={action.id}>
              <PageButton variant="ghost" {...action} />
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
