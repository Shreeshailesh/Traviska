import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { type PolicyTabKey } from "../data/policies";
import { PolicyModal } from "../components/PolicyModal";

interface PolicyModalOptions {
  policyVersion?: string;
}

interface PolicyModalContextValue {
  isOpen: boolean;
  activeTab: PolicyTabKey;
  policyVersion?: string;
  openPolicyModal: (tab?: PolicyTabKey, options?: PolicyModalOptions) => void;
  closePolicyModal: () => void;
  setActiveTab: (tab: PolicyTabKey) => void;
}

const PolicyModalContext = createContext<PolicyModalContextValue | null>(null);

export const PolicyModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PolicyTabKey>("cancellation");
  const [policyVersion, setPolicyVersion] = useState<string | undefined>(undefined);
  const openerRef = useRef<HTMLElement | null>(null);

  const openPolicyModal = useCallback((tab: PolicyTabKey = "cancellation", options?: PolicyModalOptions) => {
    if (document.activeElement instanceof HTMLElement) {
      openerRef.current = document.activeElement;
    }
    setActiveTab(tab);
    setPolicyVersion(options?.policyVersion);
    setIsOpen(true);
  }, []);

  const closePolicyModal = useCallback(() => {
    setIsOpen(false);
    setPolicyVersion(undefined);
    requestAnimationFrame(() => {
      openerRef.current?.focus?.();
    });
  }, []);

  return (
    <PolicyModalContext.Provider
      value={{
        isOpen,
        activeTab,
        policyVersion,
        openPolicyModal,
        closePolicyModal,
        setActiveTab,
      }}
    >
      {children}
      <PolicyModal
        isOpen={isOpen}
        activeTab={activeTab}
        policyVersion={policyVersion}
        onSelectTab={setActiveTab}
        onClose={closePolicyModal}
      />
    </PolicyModalContext.Provider>
  );
};

export function usePolicyModal() {
  const ctx = useContext(PolicyModalContext);
  if (!ctx) {
    throw new Error("usePolicyModal must be used inside PolicyModalProvider");
  }
  return ctx;
}
