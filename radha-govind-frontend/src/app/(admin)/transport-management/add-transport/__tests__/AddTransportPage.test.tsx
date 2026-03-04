import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockBack = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: ({ name, value, onChange, placeholder }: any) => <input name={name} value={value} onChange={onChange} placeholder={placeholder} /> }));

import AddTransportPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) }) as jest.Mock;
});

describe('Add Transport Page', () => {
    test('renders Add Transport breadcrumb', () => {
        render(<AddTransportPage />);
        expect(screen.getByText('Add Transport')).toBeInTheDocument();
    });

    test('renders Add New Transport card', () => {
        render(<AddTransportPage />);
        expect(screen.getByText('Add New Transport')).toBeInTheDocument();
    });

    test('renders Transport Name input', () => {
        render(<AddTransportPage />);
        expect(screen.getByPlaceholderText('E.g., SRS Travels')).toBeInTheDocument();
    });

    test('renders Save Transport button', () => {
        render(<AddTransportPage />);
        expect(screen.getByText('Save Transport')).toBeInTheDocument();
    });

    test('renders Cancel button', () => {
        render(<AddTransportPage />);
        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    test('clicking Cancel calls router.back', () => {
        render(<AddTransportPage />);
        fireEvent.click(screen.getByText('Cancel'));
        expect(mockBack).toHaveBeenCalled();
    });

    test('shows alert when transport name is empty', async () => {
        render(<AddTransportPage />);
        fireEvent.click(screen.getByText('Save Transport'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Transport Name is required'));
    });

    test('saves successfully when form is filled', async () => {
        render(<AddTransportPage />);
        fireEvent.change(screen.getByPlaceholderText('E.g., SRS Travels'), { target: { name: 'name', value: 'MyTruck' } });
        fireEvent.click(screen.getByText('Save Transport'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Transport saved successfully!'));
    });
});
