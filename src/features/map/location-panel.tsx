"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Check, CheckCircle2, Link2, MapPin, PlayCircle, X } from "lucide-react";
import { RUMOR_LEVELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { MapCategory, MapLocation } from "@/lib/map-data";
import { CategoryBadge } from "@/features/map/map-sidebar";

interface LocationPanelProps {
  location: MapLocation;
  category?: MapCategory;
  found: boolean;
  onToggleFound: () => void;
  onClose: () => void;
  shareUrl: string;
}

export function LocationPanel({ location, category, found, onToggleFound, onClose, shareUrl }: LocationPanelProps) {
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(!location.spoiler);
  const status = RUMOR_LEVELS[location.status];

  useEffect(() => {
    setRevealed(!location.spoiler);
    setCopied(false);
  }, [location.id, location.spoiler]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article className="flex max-h-full flex-col overflow-hidden" aria-labelledby="map-location-title">
      {location.image ? (
        <div className="relative aspect-video w-full shrink-0 overflow-hidden">
          <Image src={location.image.url} alt={location.image.alt} fill sizes="380px" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-vice-black/80 to-transparent" />
        </div>
      ) : null}

      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-2 top-2 z-10 rounded-full bg-vice-black/70 p-1.5 text-muted-foreground backdrop-blur hover:text-neon-pink"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="min-h-0 overflow-y-auto p-4">
        <div className="flex flex-wrap items-center gap-2 pr-8">
          {category && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              <CategoryBadge category={category} size="sm" />
              {category.title}
            </span>
          )}
          <span
            className="rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest"
            style={{ color: status.color, borderColor: `${status.color}55` }}
          >
            {status.label}
          </span>
        </div>

        <h2 id="map-location-title" className="mt-2 font-display text-lg font-bold uppercase leading-tight tracking-wide">
          {location.title}
        </h2>
        {location.region && (
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-neon-pink" />
            {location.region.slug.endsWith("-county") ? (
              location.region.title
            ) : (
              <Link href={`/wiki/locations/${location.region.slug}`} className="hover:text-neon-blue">
                {location.region.title}
              </Link>
            )}
          </p>
        )}
        {location.approximate && (
          <p className="mt-2 rounded border border-neon-yellow/25 bg-neon-yellow/5 px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-neon-yellow/90">
            Approximate position: in the right area, exact spot not verified yet
          </p>
        )}

        {location.description && (
          <div className="relative mt-3">
            <p className={cn("text-sm leading-relaxed text-foreground/85", !revealed && "select-none blur-sm")}>
              {location.description}
            </p>
            {!revealed && (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="absolute inset-0 flex items-center justify-center font-mono text-[11px] uppercase tracking-widest text-neon-yellow"
              >
                Spoiler — tap to reveal
              </button>
            )}
          </div>
        )}

        {location.credit && (
          <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Source: {location.credit}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {category?.trackable && (
            <button
              type="button"
              onClick={onToggleFound}
              aria-pressed={found}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-2 font-mono text-[11px] uppercase tracking-widest transition-colors",
                found
                  ? "bg-neon-green/15 text-neon-green ring-1 ring-neon-green/40"
                  : "bg-vice-sunset text-white hover:brightness-110",
              )}
            >
              {found ? <CheckCircle2 className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              {found ? "Found" : "Mark as found"}
            </button>
          )}
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-neon-blue"
          >
            <Link2 className="h-4 w-4" />
            {copied ? "Copied" : "Copy link"}
          </button>
          {location.videoUrl && (
            <a
              href={location.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-neon-pink"
            >
              <PlayCircle className="h-4 w-4" /> Video
            </a>
          )}
          {location.wiki && (
            <Link
              href={`/wiki/${location.wiki}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-neon-blue"
            >
              <BookOpen className="h-4 w-4" /> Wiki file
            </Link>
          )}
          {location.link && (
            <Link
              href={location.link.href}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-neon-blue"
            >
              {location.link.label} →
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
