import { BrowserRouter, Routes, Route } from "react-router-dom";
import Admin from "./Admin";
import Book from "./pages/Book";
import List from "./pages/FamList";
import BookEditor from "./pages/BookEditor";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Admin />} />
        <Route path="/book" element={<Book />} />
        <Route path="/book-editor" element={<BookEditor />} />
        <Route path="/List" element={<List />} />
      </Routes>
    </BrowserRouter>
  );
}
