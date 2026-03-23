export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md p-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Clow</h1>
          <p className="text-gray-500 mt-1">Remote Shelf Intelligence</p>
        </div>
        {children}
      </div>
    </div>
  )
}
