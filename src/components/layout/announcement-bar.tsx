export function AnnouncementBar({ text = "Natural wellness, carefully selected for you" }: Readonly<{ text?: string }>) {
  return (
    <div className="bg-forest px-4 py-2 text-center text-xs font-semibold tracking-wide text-white sm:text-sm">
      {text}
    </div>
  );
}
