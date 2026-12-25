#import <VozPuenteSpec/VozPuenteSpec.h>
#import "SwiftBridge.h"

@interface VozTranslatorModule : NativeTranslatorSpecBase <NativeTranslatorSpec>
@end

@implementation VozTranslatorModule {
  TranslatorEngine *_engine;
}

+ (NSString *)moduleName { return @"VozTranslator"; }
+ (BOOL)requiresMainQueueSetup { return NO; }

- (instancetype)init {
  if (self = [super init]) { _engine = [TranslatorEngine new]; }
  return self;
}

- (void)status:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_engine status:^(NSString *status) { resolve(status); }];
}

- (void)download:(BOOL)allowCellular resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  // iOS decides which network to use and shows its own sheet.
  [_engine download:^(NSString *code) {
    if (code != nil) { reject(code, code, nil); } else { resolve(nil); }
  }];
}

- (void)translate:(NSString *)text
             from:(NSString *)from
               to:(NSString *)to
          resolve:(RCTPromiseResolveBlock)resolve
           reject:(RCTPromiseRejectBlock)reject {
  [_engine translate:text from:from to:to done:^(NSString *result, NSString *code) {
    if (code != nil) { reject(code, code, nil); } else { resolve(result); }
  }];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeTranslatorSpecJSI>(params);
}

@end
