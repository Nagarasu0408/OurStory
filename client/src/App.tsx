import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import DashboardPage from "./pages/DashboardPage";
import CreateBookPage from "./pages/CreateBookPage";
import BookDetailsPage from "./pages/BookDetailsPage";
import CreateRoomPage from "./pages/CreateRoomPage";
import RoomDetailsPage from "./pages/RoomDetailsPage";
import RoomEditorPage from "./pages/RoomEditorPage";

import LibraryPage, { ReaderRoute } from "./pages/LibraryPage";

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <main className="center-screen"><div className="loader" />Loading OurStory...</main>;
  return <Navigate to={user ? "/library" : "/login"} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<DashboardPage />} />
        <Route path="/dashboard" element={<Navigate to="/profile" replace />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/library/:bookId" element={<ReaderRoute />} />
        <Route path="/books/new" element={<CreateBookPage />} />
        <Route path="/books/:bookId" element={<BookDetailsPage />} />
        <Route path="/rooms/new" element={<CreateRoomPage />} />
        <Route path="/rooms/:roomId/editor" element={<RoomEditorPage />} />
        <Route path="/rooms/:roomId" element={<RoomDetailsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
