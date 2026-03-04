import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/components/form/input/InputField', () => ({
    __esModule: true, default: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true, default: ({ children }: any) => <label>{children}</label>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true, default: ({ children, type }: any) => <button type={type || 'button'}>{children}</button>,
}));

import SignInPage from '../page';

beforeEach(() => {
    mockPush.mockClear();
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ token: 'abc123' }),
    }) as jest.Mock;
});

describe('Sign In Page', () => {
    test('renders Admin Sign In heading', () => {
        render(<SignInPage />);
        expect(screen.getByText('Admin Sign In')).toBeInTheDocument();
    });

    test('renders email and password fields', () => {
        render(<SignInPage />);
        expect(screen.getByText('Email')).toBeInTheDocument();
        expect(screen.getByText('Password')).toBeInTheDocument();
    });

    test('renders Sign In button', () => {
        render(<SignInPage />);
        expect(screen.getByText('Sign In')).toBeInTheDocument();
    });

    test('toggles password visibility', () => {
        render(<SignInPage />);
        const toggleBtn = screen.getByRole('button', { name: /show password/i });
        fireEvent.click(toggleBtn);
        expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();
    });

    test('shows error on failed login', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: false, json: async () => ({ message: 'Invalid credentials' }),
        });
        render(<SignInPage />);
        fireEvent.submit(screen.getByText('Sign In').closest('button')!);
        await waitFor(() => {
            expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
        });
    });

    test('redirects to "/" on success', async () => {
        render(<SignInPage />);
        fireEvent.submit(screen.getByText('Sign In').closest('button')!);
        await waitFor(() => {
            expect(mockPush).toHaveBeenCalledWith('/');
        });
    });
});
