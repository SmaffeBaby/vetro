<template>
  <div class="min-h-screen bg-white">
    <Header @request="navigateTo('/contacts#write-us')" />
    <main>
      <div class="overflow-x-clip bg-[rgba(244,243,244,1)]">
        <div class="relative isolate mx-auto max-w-480">
          <Hero @request="navigateTo('/contacts#write-us')" />
          <Skills />
          <AboutCard @request="navigateTo('/contacts#write-us')" />
        </div>
      </div>
      <ObjectsPreview />
      <Why />
      <HowWork />
      <div class="home-license-costs mx-auto grid max-w-480 gap-5 px-5 pb-16 tablet:px-8 tablet:pb-24 desktop:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)] desktop:px-[4.95%] desktop:pb-32">
        <License />
        <Costs />
      </div>
      <FAQ />
      <Contacts @request="navigateTo('/contacts#write-us')" />
    </main>
    <Footer @request="navigateTo('/contacts#write-us')" />
  </div>
</template>

<style scoped>
@media (max-width: 767px) {
  .home-license-costs { gap: 0; padding-inline: 0; padding-bottom: 56px; }
  .home-license-costs :deep(.site-license) { margin-inline: 0; }
}
</style>
