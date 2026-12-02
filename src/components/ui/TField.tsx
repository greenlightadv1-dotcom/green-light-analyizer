"use client";

import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { useTranslation } from "@/components/LocaleProvider";

/** An input whose placeholder is a dictionary key (placeholders must be strings, so <T> cannot be used). */
export function TInput({ phKey, ...rest }: { phKey: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "placeholder">) {
  const { t } = useTranslation();
  return <input {...rest} placeholder={t(phKey)} />;
}

export function TTextarea({ phKey, ...rest }: { phKey: string } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "placeholder">) {
  const { t } = useTranslation();
  return <textarea {...rest} placeholder={t(phKey)} />;
}
