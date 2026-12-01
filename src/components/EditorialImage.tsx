import { useState } from "react";
import { ShieldCheck } from "lucide-react";

interface EditorialImageProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}

export default function EditorialImage({
  src,
  alt,
  fallbackTitle,
  className = "h-full w-full object-cover",
}: EditorialImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-200 via-zinc-100 to-blue-50 p-6 text-center text-zinc-700">
        <ShieldCheck className="h-8 w-8 text-blue-700" />
        <p className="mt-2 text-sm font-medium text-zinc-800">
          {fallbackTitle}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
