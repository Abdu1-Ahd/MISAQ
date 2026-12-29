export function InlineError({ message }: { message: string }) {
  return (
    <p role="alert" className="animate-rise rounded-md bg-danger-light px-3 py-2 text-sm font-medium text-danger-dark">
      {message}
    </p>
  )
}
