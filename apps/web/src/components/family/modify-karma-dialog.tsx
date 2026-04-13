"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { FamilyMember } from "@/lib/api-client";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectOperationError,
  selectOperationLoading,
  setMemberKarma,
} from "@/store/slices/family.slice";

interface ModifyKarmaDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  member: FamilyMember | null;
  familyId: string;
  currentKarma: number;
  dict: {
    modifyKarmaDialog: {
      title: string;
      description: string;
      valueLabel: string;
      valuePlaceholder: string;
      valueHelper: string;
      descriptionLabel: string;
      descriptionPlaceholder: string;
      cancel: string;
      save: string;
      success: string;
    };
    errors: {
      modifyKarmaFailed: string;
      invalidValue: string;
      valueTooHigh: string;
      valueTooLow: string;
    };
  };
}

export function ModifyKarmaDialog({
  isOpen,
  onClose,
  onSuccess,
  member,
  familyId,
  currentKarma,
  dict,
}: ModifyKarmaDialogProps) {
  const dispatch = useAppDispatch();
  const isLoading = useAppSelector(selectOperationLoading("setMemberKarma"));
  const error = useAppSelector(selectOperationError("setMemberKarma"));
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const [value, setValue] = useState("");
  const [description, setDescription] = useState("");
  const [valueError, setValueError] = useState<string | null>(null);

  // Reset form when dialog opens
  useEffect(() => {
    if (isOpen) {
      setValue("");
      setDescription("");
      setValueError(null);
    }
  }, [isOpen]);

  // Validate karma value
  const validateValue = (
    input: string,
  ): { isValid: boolean; error: string | null } => {
    if (!input.trim()) {
      return { isValid: false, error: null };
    }

    const parsed = Number.parseInt(input, 10);

    if (Number.isNaN(parsed)) {
      return { isValid: false, error: dict.errors.invalidValue };
    }

    if (parsed < 0) {
      return { isValid: false, error: dict.errors.valueTooLow };
    }

    if (parsed > 100000) {
      return { isValid: false, error: dict.errors.valueTooHigh };
    }

    return { isValid: true, error: null };
  };

  const handleValueChange = (newValue: string) => {
    setValue(newValue);
    if (newValue.trim()) {
      const validation = validateValue(newValue);
      setValueError(validation.error);
    } else {
      setValueError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validation = validateValue(value);
    if (!validation.isValid) {
      setValueError(validation.error || dict.errors.invalidValue);
      return;
    }

    const parsedValue = Number.parseInt(value, 10);

    try {
      await dispatch(
        setMemberKarma({
          familyId,
          userId: member?.memberId || "",
          value: parsedValue,
          description: description.trim() || undefined,
        }),
      ).unwrap();

      toast.success(dict.modifyKarmaDialog.success);
      onSuccess?.();
      onClose();
    } catch (_err) {
      toast.error(dict.errors.modifyKarmaFailed, {
        description: error || undefined,
      });
    }
  };

  const isFormValid = value.trim() && !valueError;

  const header = (
    <>
      <DialogTitle>{dict.modifyKarmaDialog.title}</DialogTitle>
      <DialogDescription>
        {dict.modifyKarmaDialog.description.replace(
          "{name}",
          member?.name || "",
        )}
      </DialogDescription>
    </>
  );

  // Desktop: Dialog
  if (isDesktop) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>{header}</DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="karma-value">
                {dict.modifyKarmaDialog.valueLabel}
              </Label>
              <Input
                id="karma-value"
                type="number"
                placeholder={dict.modifyKarmaDialog.valuePlaceholder}
                value={value}
                onChange={(e) => handleValueChange(e.target.value)}
                disabled={isLoading}
                inputMode="numeric"
              />
              <p className="text-xs text-muted-foreground">
                {dict.modifyKarmaDialog.valueHelper}
              </p>
              {valueError && (
                <p className="text-xs text-destructive">{valueError}</p>
              )}
              {member && (
                <p className="text-xs text-muted-foreground">
                  Current: {currentKarma} Karma
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="karma-description">
                {dict.modifyKarmaDialog.descriptionLabel}
              </Label>
              <Textarea
                id="karma-description"
                placeholder={dict.modifyKarmaDialog.descriptionPlaceholder}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isLoading}
                rows={3}
              />
            </div>
          </form>

          <DialogFooter>
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              {dict.modifyKarmaDialog.cancel}
            </Button>
            <Button onClick={handleSubmit} disabled={!isFormValid || isLoading}>
              {isLoading ? "Setting..." : dict.modifyKarmaDialog.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  // Mobile: Drawer
  return (
    <Drawer open={isOpen} onOpenChange={onClose} repositionInputs={false}>
      <DrawerContent>
        <DrawerHeader className="text-left">{header}</DrawerHeader>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 px-4"
          method="dialog"
        >
          <div className="space-y-2">
            <Label htmlFor="karma-value-mobile">
              {dict.modifyKarmaDialog.valueLabel}
            </Label>
            <Input
              id="karma-value-mobile"
              type="number"
              placeholder={dict.modifyKarmaDialog.valuePlaceholder}
              value={value}
              onChange={(e) => handleValueChange(e.target.value)}
              disabled={isLoading}
              inputMode="numeric"
            />
            <p className="text-xs text-muted-foreground">
              {dict.modifyKarmaDialog.valueHelper}
            </p>
            {valueError && (
              <p className="text-xs text-destructive">{valueError}</p>
            )}
            {member && (
              <p className="text-xs text-muted-foreground">
                Current: {currentKarma} Karma
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="karma-description-mobile">
              {dict.modifyKarmaDialog.descriptionLabel}
            </Label>
            <Textarea
              id="karma-description-mobile"
              placeholder={dict.modifyKarmaDialog.descriptionPlaceholder}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLoading}
              rows={3}
            />
          </div>
        </form>

        <DrawerFooter className="gap-2 pt-2">
          <Button
            onClick={handleSubmit}
            disabled={!isFormValid || isLoading}
            className="w-full"
          >
            {isLoading ? "Setting..." : dict.modifyKarmaDialog.save}
          </Button>
          <DrawerClose asChild>
            <Button variant="outline" disabled={isLoading} className="w-full">
              {dict.modifyKarmaDialog.cancel}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
