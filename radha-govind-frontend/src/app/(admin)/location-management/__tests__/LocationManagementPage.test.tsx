import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

// Setup window.location mock before anything else
const originalLocation = window.location;
beforeAll(() => {
    delete (window as any).location;
    window.location = { ...originalLocation, href: '', assign: jest.fn(), replace: jest.fn() };
});
afterAll(() => {
    window.location = originalLocation;
});

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled, type }: any) => <button type={type} onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/icons', () => ({ PlusIcon: () => <span>+</span>, TrashBinIcon: () => <span>🗑</span> }));
jest.mock('@/components/ui/modal', () => ({ Modal: ({ isOpen, children, onClose }: any) => isOpen ? <div data-testid="modal">{children}<button onClick={onClose}>Close</button></div> : null }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: (props: any) => <input {...props} /> }));

import LocationManagementPage from '../page';

const mockLocations = [
    { id: 1, name: 'Location A', party: 'Party X', location: 'City A', address: 'Addr A', 'Handler Name': 'John', 'Handler Mobile': '9999' }
];

describe('Location Management Page', () => {
    let errorSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        window.location.href = '';

        window.alert = jest.fn();
        window.confirm = jest.fn().mockReturnValue(true);
        errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });

        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (url.includes('/api/plant')) {
                if (init?.method === 'POST' || init?.method === 'DELETE') {
                    return Promise.resolve({ ok: true });
                }
                return Promise.resolve({ ok: true, json: async () => ({ data: mockLocations }) });
            }
            return Promise.resolve({ ok: true, json: async () => ({}) });
        }) as any;
    });

    afterEach(() => {
        if (errorSpy) errorSpy.mockRestore();
    });

    test('renders basic elements and loading state', async () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as any;
        render(<LocationManagementPage />);
        expect(screen.getByText('Location Management')).toBeInTheDocument();
        expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    test('handles navigation buttons', async () => {
        await act(async () => { render(<LocationManagementPage />); });
        fireEvent.click(screen.getByText('Add Location'));
        expect(window.location.href).toContain('/admin/location-management/add-location');

        fireEvent.click(screen.getByText('View All Locations'));
        expect(window.location.href).toContain('/admin/location-management/view-location');
    });

    test('opens modal and handles form submission success', async () => {
        await act(async () => { render(<LocationManagementPage />); });
        await waitFor(() => expect(screen.getByText('Location A')).toBeInTheDocument());

        fireEvent.click(screen.getByText('Add New Location'));
        expect(screen.getByTestId('modal')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Location Name*'), { target: { name: 'name', value: 'New Loc' } });
        fireEvent.change(screen.getByLabelText('Party Name'), { target: { name: 'party', value: 'New Party' } });

        await act(async () => { fireEvent.click(screen.getByText('Save Location')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/plant'), expect.objectContaining({ method: 'POST' }));
        expect(window.alert).toHaveBeenCalledWith('Location Added Successfully!');
        expect(screen.queryByTestId('modal')).not.toBeInTheDocument();
    });

    test('handles form submission error', async () => {
        await act(async () => { render(<LocationManagementPage />); });
        fireEvent.click(screen.getByText('Add New Location'));

        (global.fetch as jest.Mock).mockImplementationOnce((url, init) => {
            if (init?.method === 'POST') return Promise.resolve({ ok: false });
            return Promise.resolve({ ok: true, json: async () => ({ data: [] }) });
        });

        await act(async () => { fireEvent.click(screen.getByText('Save Location')); });
        expect(window.alert).toHaveBeenCalledWith('Failed to add location');

        // Exception
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Crash'));
        await act(async () => { fireEvent.click(screen.getByText('Save Location')); });
        expect(window.alert).toHaveBeenCalledWith('Error connecting to server');
    });

    test('handles row deletion', async () => {
        await act(async () => { render(<LocationManagementPage />); });
        await waitFor(() => screen.getByText('Location A'));

        fireEvent.click(screen.getByTitle('Delete'));
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/plant/1'), expect.objectContaining({ method: 'DELETE' }));

        // Deletion failure
        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false });
        fireEvent.click(screen.getByTitle('Delete'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Delete failed'));

        // Deletion Exception
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Fail'));
        fireEvent.click(screen.getByTitle('Delete'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Delete failed'));
    });

    test('handles fetch locations error', async () => {
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Fetch fail'));
        await act(async () => { render(<LocationManagementPage />); });
        await waitFor(() => expect(errorSpy).toHaveBeenCalledWith('Fetch Error:', expect.any(Error)));
    });

    test('closes modal with Cancel button', async () => {
        await act(async () => { render(<LocationManagementPage />); });
        fireEvent.click(screen.getByText('Add New Location'));
        expect(screen.getByTestId('modal')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Cancel'));
        expect(screen.queryByTestId('modal')).not.toBeInTheDocument();
    });
});
