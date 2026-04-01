import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockBack = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ back: mockBack, push: jest.fn() }) }));
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled, type }: any) => <button onClick={onClick} disabled={disabled} type={type || 'button'}>{children}</button> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: ({ name, value, onChange, placeholder }: any) => <input name={name} value={value} onChange={onChange} placeholder={placeholder} /> }));

import AddPartyPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) }) as jest.Mock;
});

describe('Add Party Page', () => {
    test('renders Add Party breadcrumb', () => {
        render(<AddPartyPage />);
        expect(screen.getByText('Add Party')).toBeInTheDocument();
    });

    test('renders Add New Party card', () => {
        render(<AddPartyPage />);
        expect(screen.getByText('Add New Party')).toBeInTheDocument();
    });

    test('renders Party Information section', () => {
        render(<AddPartyPage />);
        expect(screen.getByText('Party Information')).toBeInTheDocument();
    });

    test('renders Save Party button', () => {
        render(<AddPartyPage />);
        expect(screen.getByText('Save Party')).toBeInTheDocument();
    });

    test('renders Cancel button', () => {
        render(<AddPartyPage />);
        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    test('clicking Cancel calls router.back', () => {
        render(<AddPartyPage />);
        fireEvent.click(screen.getByText('Cancel'));
        expect(mockBack).toHaveBeenCalled();
    });

    test('shows alert when saving without Party Name', async () => {
        render(<AddPartyPage />);
        fireEvent.click(screen.getByText('Save Party'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Party Name is required'));
    });

    test('renders Party Name input', () => {
        render(<AddPartyPage />);
        expect(screen.getByPlaceholderText('Enter party name')).toBeInTheDocument();
    });

    test('renders Contact Number input', () => {
        render(<AddPartyPage />);
        // Two inputs share "E.g., 9876543210" placeholder (contactno + hNo), so use getAllBy
        const phoneInputs = screen.getAllByPlaceholderText('E.g., 9876543210');
        expect(phoneInputs.length).toBeGreaterThan(0);
    });

    test('typing in Party Name updates input', () => {
        render(<AddPartyPage />);
        const input = screen.getByPlaceholderText('Enter party name');
        fireEvent.change(input, { target: { name: 'pname', value: 'New Party' } });
        expect((input as HTMLInputElement).value).toBe('New Party');
    });
});
