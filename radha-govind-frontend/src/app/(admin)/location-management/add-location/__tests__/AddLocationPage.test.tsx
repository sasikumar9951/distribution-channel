import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockBack = jest.fn();
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ back: mockBack, push: mockPush }) }));
jest.mock('@react-google-maps/api', () => ({
    GoogleMap: ({ children }: any) => <div data-testid="map">{children}</div>,
    useJsApiLoader: () => ({ isLoaded: false }),
    Marker: () => <div data-testid="marker" />,
}));
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: ({ value, onChange, placeholder }: any) => <input value={value} onChange={onChange} placeholder={placeholder} /> }));

import AddLocationPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [{ id: 1, pname: 'Party A', city: 'Chennai', state: 'TN' }] }) }) as jest.Mock;
});

describe('Add Location Page', () => {
    test('renders Add New Location breadcrumb', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Add New Location')).toBeInTheDocument());
    });

    test('renders Location Details card', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Location Details')).toBeInTheDocument());
    });

    test('renders Google Map placeholder when not loaded', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Google Map Here (Requires API Key)')).toBeInTheDocument());
    });

    test('renders Location Name input', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('E.g., Chennai Port')).toBeInTheDocument());
    });

    test('renders Address input', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Map la select pannunga...')).toBeInTheDocument());
    });

    test('renders Save Location button', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Save Location')).toBeInTheDocument());
    });

    test('renders Cancel button', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Cancel')).toBeInTheDocument());
    });

    test('clicking Cancel calls router.back', async () => {
        render(<AddLocationPage />);
        await waitFor(() => screen.getByText('Cancel'));
        fireEvent.click(screen.getByText('Cancel'));
        expect(mockBack).toHaveBeenCalled();
    });

    test('shows alert when no party selected', async () => {
        render(<AddLocationPage />);
        await waitFor(() => screen.getByText('Save Location'));
        fireEvent.click(screen.getByText('Save Location'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Please select a Party'));
    });

    test('loads parties in dropdown after fetch', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('-- Select a Party --')).toBeInTheDocument());
    });
});
