import useAuthStore from "../store/authStore";

function Dashboard() {
  const user = useAuthStore((state) => state.user);


  return <h1>Welcome, {user?.name || "Guest"}!</h1>;
}

export default Dashboard;