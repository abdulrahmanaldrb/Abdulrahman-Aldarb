import React from 'react';
import { useNavigate } from 'react-router-dom';
import SettingsPageComp from '../../components/SettingsPage';

const SettingsPage: React.FC = () => {
    const navigate = useNavigate();

    return (
        <SettingsPageComp
            onBack={() => navigate('/')}
            showToast={(msg) => alert(msg)}
        />
    );
};

export default SettingsPage;
