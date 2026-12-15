import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

export default buildModule('SealedCupsModule', (m) => {
  const sealedCups = m.contract('SealedCups');

  return { sealedCups };
});
