import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Login from '../../components/Login';
import { AppProvider } from '../../context/AppContext';

// Mock dependencies
vi.mock('../../services/authService', () => ({
    signIn: vi.fn(),
    signUp: vi.fn(),
    signInWithGoogle: vi.fn(),
    requestPasswordResetEmail: vi.fn(),
}));

vi.mock('../../components/icons', () => ({
    ModelIcon: () => <div data-testid="model-icon" />,
}));

describe('Login Component', () => {
    const mockLogin = vi.fn();
    const mockSignUp = vi.fn();

    it('renders login form by default', () => {
        render(
            <AppProvider>
                <Login onLogin={mockLogin} onSignUp={mockSignUp} />
            </AppProvider>
        );

        expect(screen.getByText(/Welcome Back/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
    });

    it('switches to signup mode', () => {
        render(
            <AppProvider>
                <Login onLogin={mockLogin} onSignUp={mockSignUp} />
            </AppProvider>
        );

        const switchButton = screen.getByText(/Sign up/i);
        fireEvent.click(switchButton);

        expect(screen.getByText(/Create Account/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Sign Up/i })).toBeInTheDocument();
    });
});
