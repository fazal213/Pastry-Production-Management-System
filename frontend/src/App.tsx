
import { Link, Route, Routes } from 'react-router'

function Home() {
  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold text-blue-600">
        PastryManagement
      </h1>
      <p className="mt-3">Welcome to the Home Page.</p>
    </div>
  )
}

function About() {
  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold text-green-600">
        About Page
      </h1>
      <p className="mt-3">React Router is working!</p>
    </div>
  )
}

function App() {
  return (
    <>
      <nav className="flex gap-6 bg-gray-800 p-4 text-white">
        <Link to="/">Home</Link>
        <Link to="/about">About</Link>
      </nav>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
      </Routes>
    </>
  )
}

export default App
