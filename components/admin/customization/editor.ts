"use client";

import { createContext, useContext } from "react";
import type { Sending } from "@/components/admin/catalogue/use-uploads";

/**
 * What the inputs need from the page around them. Photos are sent from up here,
 * because a card can be folded while one is still on its way.
 */
export interface Editor {
  /** `target` is the path of the photo in the form. */
  upload: (files: File[], target: string) => void;
  sending: Sending[];
  problem?: string;
  problemAt?: string;
  /** Goes up whenever the form starts over: after a save, or a discard. */
  round: number;
  /** "smashfire.ps", for showing a page the way a search engine does. */
  siteHost: string;
}

export const EditorContext = createContext<Editor>({
  upload: () => {},
  sending: [],
  round: 0,
  siteHost: "",
});

export const useEditor = () => useContext(EditorContext);
