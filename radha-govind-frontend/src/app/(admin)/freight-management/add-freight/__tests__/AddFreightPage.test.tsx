import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled, type }: any) => <button onClick={onClick} disabled={disabled} type={type || 'button'}>{children}</button> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: ({ id, name, value, onChange, placeholder, type }: any) => <input id={id} name={name} value={value} onChange={onChange} placeholder={placeholder} type={type} /> }));

import AddFreightPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) }) as jest.Mock;
});

describe('Add Freight Page', () => {
    test('renders Add Freight breadcrumb', () => {
        render(<AddFreightPage />);
        expect(screen.getByText('Add Freight')).toBeInTheDocument();
    });

    test('renders Add New Freight card', () => {
        render(<AddFreightPage />);
        expect(screen.getByText('Add New Freight')).toBeInTheDocument();
    });

    test('renders From Party input', () => {
        render(<AddFreightPage />);
        expect(screen.getByPlaceholderText('Enter source party')).toBeInTheDocument();
    });

    test('renders To Party input', () => {
        render(<AddFreightPage />);
        expect(screen.getByPlaceholderText('Enter destination party')).toBeInTheDocument();
    });

    test('renders Save Freight button', () => {
        render(<AddFreightPage />);
        expect(screen.getByText('Save Freight')).toBeInTheDocument();
    });

    test('renders Cancel button', () => {
        render(<AddFreightPage />);
        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    test('clicking Cancel navigates to freight-management', () => {
        render(<AddFreightPage />);
        fireEvent.click(screen.getByText('Cancel'));
        expect(mockPush).toHaveBeenCalledWith('/admin/freight-management');
    });

    test('successfully submits and shows alert', async () => {
        render(<AddFreightPage />);
        fireEvent.click(screen.getByText('Save Freight'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Freight added successfully!'));
    });
});
