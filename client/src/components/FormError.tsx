export function FormError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="rounded-lg bg-bad-soft px-4 py-2.5 text-sm text-bad">
      {message}
    </p>
  ) : null;
}
