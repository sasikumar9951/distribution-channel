import { renderHook, act } from '@testing-library/react';
import { useModal } from '../useModal';

describe('useModal hook', () => {
    test('starts closed by default', () => {
        const { result } = renderHook(() => useModal());
        expect(result.current.isOpen).toBe(false);
    });

    test('starts open when initialState is true', () => {
        const { result } = renderHook(() => useModal(true));
        expect(result.current.isOpen).toBe(true);
    });

    test('openModal sets isOpen to true', () => {
        const { result } = renderHook(() => useModal(false));
        act(() => result.current.openModal());
        expect(result.current.isOpen).toBe(true);
    });

    test('closeModal sets isOpen to false', () => {
        const { result } = renderHook(() => useModal(true));
        act(() => result.current.closeModal());
        expect(result.current.isOpen).toBe(false);
    });

    test('toggleModal toggles the state', () => {
        const { result } = renderHook(() => useModal(false));
        act(() => result.current.toggleModal());
        expect(result.current.isOpen).toBe(true);
        act(() => result.current.toggleModal());
        expect(result.current.isOpen).toBe(false);
    });
});
