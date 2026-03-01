import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: ({ type, placeholder, value, onChange }: any) => <input type={type} placeholder={placeholder} value={value} onChange={onChange} /> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled, type, className }: any) => <button type={type || 'button'} onClick={onClick} disabled={disabled} className={className}>{children}</button> }));

import SignInForm from '../SignInForm';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ token: 'abc', name: 'Admin' }) }) as jest.Mock;
    localStorage.clear();
});

describe('SignInForm', () => {
    test('renders Admin Sign In heading', () => {
        render(<SignInForm />);
        expect(screen.getByText('Admin Sign In')).toBeInTheDocument();
    });

    test('renders email input', () => {
        render(<SignInForm />);
        expect(screen.getByPlaceholderText('admin@gmail.com')).toBeInTheDocument();
    });

    test('renders password input', () => {
        render(<SignInForm />);
        expect(screen.getByPlaceholderText('admin123')).toBeInTheDocument();
    });

    test('renders Sign in button', () => {
        render(<SignInForm />);
        expect(screen.getByText('Sign in')).toBeInTheDocument();
    });

    test('toggles password visibility', () => {
        render(<SignInForm />);
        const toggleBtn = screen.getByLabelText('Show password');
        const passwordInput = screen.getByPlaceholderText('admin123');
        expect(passwordInput).toHaveAttribute('type', 'password');
        fireEvent.click(toggleBtn);
        expect(passwordInput).toHaveAttribute('type', 'text');
    });

    test('successful login stores token and navigates', async () => {
        render(<SignInForm />);
        fireEvent.change(screen.getByPlaceholderText('admin@gmail.com'), { target: { value: 'admin@test.com' } });
        fireEvent.change(screen.getByPlaceholderText('admin123'), { target: { value: 'password123' } });
        fireEvent.click(screen.getByText('Sign in'));
        await waitFor(() => {
            expect(localStorage.getItem('token')).toBe('abc');
            expect(mockPush).toHaveBeenCalledWith('/');
        });
    });

    test('shows error message on failed login', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, json: async () => ({ message: 'Invalid credentials' }) });
        render(<SignInForm />);
        fireEvent.click(screen.getByText('Sign in'));
        await waitFor(() => expect(screen.getByText('Invalid credentials')).toBeInTheDocument());
    });

    test('shows network error message on fetch failure', async () => {
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));
        render(<SignInForm />);
        fireEvent.click(screen.getByText('Sign in'));
        await waitFor(() => expect(screen.getByText('Could not connect to the server.')).toBeInTheDocument());
    });
});
