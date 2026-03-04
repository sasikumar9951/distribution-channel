import { renderHook } from '@testing-library/react';
import useGoBack from '../useGoBack';

const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('next/navigation', () => ({
    useRouter: () => ({
        back: mockBack,
        push: mockPush,
    }),
}));

describe('useGoBack hook', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('calls router.back() when history length > 1', () => {
        Object.defineProperty(globalThis, 'history', {
            value: { length: 3 },
            writable: true,
        });
        const { result } = renderHook(() => useGoBack());
        result.current();
        expect(mockBack).toHaveBeenCalled();
        expect(mockPush).not.toHaveBeenCalled();
    });

    test('calls router.push("/") when history length is 1', () => {
        Object.defineProperty(globalThis, 'history', {
            value: { length: 1 },
            writable: true,
        });
        const { result } = renderHook(() => useGoBack());
        result.current();
        expect(mockPush).toHaveBeenCalledWith('/');
        expect(mockBack).not.toHaveBeenCalled();
    });
});
