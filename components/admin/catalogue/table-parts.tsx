"use client";

import Image from "next/image";
import { SearchIcon } from "@/components/ui/icons";

/** The white square at the start of a row. */
export function Thumb({ src, name }: { src: string | null; name: string }) {
  return (
    <span className="grid size-[46px] place-items-center overflow-hidden rounded-[13px] border-[3px] border-ox bg-white">
      {src ? (
        <Image
          src={src}
          alt=""
          width={46}
          height={46}
          className="size-full object-contain"
        />
      ) : (
        <span aria-hidden className="display text-[18px] text-ox/40">
          {name.charAt(0)}
        </span>
      )}
    </span>
  );
}

export function SearchBox({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-[1_1_220px] items-center gap-2.5 rounded-full border-[3px] border-ox bg-white px-4 py-[9px]">
      <SearchIcon className="size-[17px] flex-none text-ox" />
      <input
        type="search"
        value={value}
        maxLength={80}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        aria-label={label}
        className="min-w-0 flex-1 border-0 bg-transparent pt-1 pb-0.5 text-[13.5px] font-semibold outline-none"
      />
    </div>
  );
}
