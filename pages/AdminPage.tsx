import React from 'react';
import { useApp } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { logOut } from '../services/authService';
import AdminPanel from '../components/AdminPanel';

const AdminPage: React.FC = () => {
    const { setUser, setIsAdmin } = useApp();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logOut();
        setUser(null);
        setIsAdmin(false);
        navigate('/login');
    };

    return (
        <AdminPanel onLogout={handleLogout} />
    );
};

export default AdminPage;
