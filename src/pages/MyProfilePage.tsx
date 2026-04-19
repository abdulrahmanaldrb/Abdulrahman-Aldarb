import React from 'react';
import { useNavigate } from 'react-router-dom';
import MyProfile from '../../components/MyProfile';

const MyProfilePage: React.FC = () => {
    const navigate = useNavigate();

    return (
        <MyProfile
            onBack={() => navigate('/')}
            showToast={(msg) => alert(msg)}
        />
    );
};

export default MyProfilePage;
