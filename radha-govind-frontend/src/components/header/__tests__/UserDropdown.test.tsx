import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import UserDropdown from '../UserDropdown';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
    useRouter: () => ({ push: mockPush }),
}));

describe('UserDropdown component', () => {
    beforeEach(() => {
        localStorage.clear();
        mockPush.mockClear();
    });

    test('renders Admin by default', () => {
        render(<UserDropdown />);
        // Username button should show (Admin is default)
        expect(screen.getAllByText('Admin').length).toBeGreaterThan(0);
    });

    test('reads userName from localStorage', () => {
        localStorage.setItem('userName', 'John');
        render(<UserDropdown />);
        expect(screen.getAllByText('John').length).toBeGreaterThan(0);
    });

    test('clicking toggle button opens dropdown', () => {
        render(<UserDropdown />);
        const toggleBtn = screen.getByRole('button');
        fireEvent.click(toggleBtn);
        expect(screen.getByText('Sign out')).toBeInTheDocument();
    });

    test('sign out removes token and redirects to signin', () => {
        localStorage.setItem('token', 'abc');
        localStorage.setItem('userName', 'Test');
        render(<UserDropdown />);
        fireEvent.click(screen.getByRole('button'));
        fireEvent.click(screen.getByText('Sign out'));
        expect(localStorage.getItem('token')).toBeNull();
        expect(mockPush).toHaveBeenCalledWith('/signin');
    });
});
