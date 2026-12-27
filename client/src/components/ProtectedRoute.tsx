import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <main className="center-screen"><div className="loader" />Checking your session...</main>;
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
