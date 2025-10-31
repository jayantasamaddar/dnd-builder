"use client";

import * as React from "react";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { FormControl } from "./form";

export interface ComboboxItem {
  /** Unique value for each item */
  value: string;
  /** Display label for each item */
  label: string;
}

export interface ComboboxTriggerProps {
  /** State of the Combobox */
  open: boolean;
  /** Unique value for each item */
  value: string;
  /** A list of ComboboxItem */
  items: ComboboxItem[];
  /** The item  for a singular combobox item.
   *
   * Used in place for: `Select {singularItemLabel}` | `No {singularItemLabel} found!` | `Search {singularItemLabel}...`.
   */
  singularItemLabel: string;
  /** Placeholder for the trigger. Defaults to: `Select {singularItemLabel}` if not specified. */
  triggerPlaceholder?: string;
}

export interface ComboboxProps {
  /** The item  for a singular combobox item.
   *
   * Used in place for: `Select {singularItemLabel}` | `No {singularItemLabel} found!` | `Search {singularItemLabel}...`.
   */
  singularItemLabel: string;
  /** Placeholder for the trigger. Defaults to: `Select {singularItemLabel}` if not specified. */
  triggerPlaceholder?: string;
  /** Placeholder for the combobox. Defaults to: `Search {singularItemLabel}...` if not specified. */
  placeholder?: string;
  /** Overrides the message displayed when the combobox search yields no results. Defaults to: `No {singularItemLabel} found!` */
  notFoundMessage?: string;
  /** List of Combobox Items */
  items: ComboboxItem[];
  /** Consume the current value of the combobox from outside it */
  onSelect?(value: string): void;
  /** Value when provided, allows external state to control the combobox */
  value?: string;
}

export function ComboBoxTrigger({
  withFormControl,
  children,
}: {
  withFormControl?: boolean;
  children: React.ReactNode;
}) {
  return (
    <PopoverTrigger asChild>
      {withFormControl ? <FormControl>{children}</FormControl> : children}
    </PopoverTrigger>
  );
}

/** A Combobox is an autocomplete input and command palette with a list of suggestions. */
export function Combobox({
  singularItemLabel,
  items,
  triggerPlaceholder,
  placeholder,
  notFoundMessage,
  onSelect,
  value,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);

  const handleSelect = React.useCallback(
    (currentValue: string) => {
      const updatedvalue = currentValue === value ? "" : currentValue;
      onSelect?.(updatedvalue);
      setOpen(false);
    },
    [value, onSelect]
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <ComboBoxTrigger withFormControl={Boolean(onSelect)}>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-80 justify-between"
        >
          {value
            ? items.find((item) => item.value === value)?.label
            : triggerPlaceholder || `Select ${singularItemLabel}...`}
          <ChevronsUpDownIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </ComboBoxTrigger>
      <PopoverContent className="w-80 p-0">
        <Command>
          <CommandInput
            placeholder={placeholder || `Search ${singularItemLabel}...`}
          />
          <CommandList>
            <CommandEmpty>
              {notFoundMessage || `No ${singularItemLabel} found.`}
            </CommandEmpty>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem key={item.value} onSelect={handleSelect}>
                  <CheckIcon
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === item.value ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
