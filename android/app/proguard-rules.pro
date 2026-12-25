# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# ML Kit creates these classes by name. Its own rule keeps the classes but not their constructors,
# and without them a release build crashes as soon as it opens.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
