export default function Book() {
  return (
    <div className="min-h-screen bg-[#F7F5EF] p-6">
      <div className="max-w-6xl mx-auto">

        <h1 className="text-3xl font-extrabold mb-4">📖 Zubairiyya Family Book</h1>

        <div className="grid md:grid-cols-4 gap-6">

          {/* Chapters */}
          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-bold mb-3">Chapters</h2>
            <ul className="space-y-2">
              <li className="cursor-pointer hover:text-orange-600">The Founder</li>
              <li className="cursor-pointer hover:text-orange-600">First Generation</li>
              <li className="cursor-pointer hover:text-orange-600">Expansion Era</li>
              <li className="cursor-pointer hover:text-orange-600">Modern Zubairiyya</li>
            </ul>
          </div>

          {/* Content */}
          <div className="md:col-span-3 bg-white rounded-2xl shadow p-6">
            <h2 className="text-xl font-bold mb-3">The Founder</h2>

            <p className="text-gray-700 leading-relaxed">
              This chapter tells the story of the founding of the Zubairiyya family...
            </p>

            <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="h-40 bg-gray-100 rounded-xl"></div>
              <div className="h-40 bg-gray-100 rounded-xl"></div>
              <div className="h-40 bg-gray-100 rounded-xl"></div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
