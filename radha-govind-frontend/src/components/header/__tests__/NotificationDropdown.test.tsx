import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, className }: any) => <a href={href} className={className}>{children}</a> }));
jest.mock('@/components/ui/dropdown/Dropdown', () => ({ Dropdown: ({ isOpen, children }: any) => isOpen ? <div role="menu">{children}</div> : null }));
jest.mock('@/components/ui/dropdown/DropdownItem', () => ({ DropdownItem: ({ children, onItemClick }: any) => <div onClick={onItemClick}>{children}</div> }));

import NotificationDropdown from '../NotificationDropdown';

describe('NotificationDropdown', () => {
    test('renders the notification bell button', () => {
        render(<NotificationDropdown />);
        expect(document.querySelector('button')).toBeInTheDocument();
    });

    test('dropdown is closed by default', () => {
        render(<NotificationDropdown />);
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    test('opens dropdown when bell is clicked', () => {
        render(<NotificationDropdown />);
        fireEvent.click(document.querySelector('button')!);
        expect(screen.getByRole('menu')).toBeInTheDocument();
    });

    test('shows Notification heading when open', () => {
        render(<NotificationDropdown />);
        fireEvent.click(document.querySelector('button')!);
        expect(screen.getByText('Notification')).toBeInTheDocument();
    });

    test('shows No new notifications message when open', () => {
        render(<NotificationDropdown />);
        fireEvent.click(document.querySelector('button')!);
        expect(screen.getByText('No new notifications')).toBeInTheDocument();
    });

    test('shows View All Notifications link', () => {
        render(<NotificationDropdown />);
        fireEvent.click(document.querySelector('button')!);
        const link = screen.getByText('View All Notifications');
        expect(link).toBeInTheDocument();
        expect(link).toHaveAttribute('href', '/mail-monitoring');
    });
});
