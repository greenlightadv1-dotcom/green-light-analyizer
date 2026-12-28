"use client";

import { useState } from "react";

/**
 * The signed-in account's picture in the app shell (sidebar and top bar).
 * Shows the photo or logo uploaded on the Media Kit (profiles.avatar_url) and
 * falls back to the first letter of the name only when there is none, or the
 * image fails to load.
 */
export function UserAvatar({
  name,
  avatarUrl,
  className = "app-avatar",
  title,
}: {
  name?: string | null;
  avatarUrl?: string | null;
  className?: string;
  title?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initial = name?.trim().charAt(0).toUpperCase() || "G";
  const showImage = Boolean(avatarUrl) && !failed;
  return (
    <span className={`${className}${showImage ? " has-image" : ""}`} title={title} aria-hidden>
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary storage URL, see CreatorProfileCard.
        <img src={avatarUrl!} alt="" onError={() => setFailed(true)} />
      ) : (
        initial
      )}
    </span>
  );
}
